-- NUI GameRender bridge: the NUI streams the game view into a hidden canvas and encodes frames from it

local CAPTURE_TIMEOUT = 10000
local CLIP_PROCESS_TIMEOUT = 60000
local CLIP_MAX_DURATION = 10000
local RENDER_WARMUP = 300

---@type table<string, integer> resource -> open game render requests
local renderRefs = {}
---@type promise?
local rawShotPromise
---@type promise?
local processedPromise
---@type promise?
local measurePromise
---@type promise?
local clipPromise

---@param action string
---@param params? table
local function sendGameRender(action, params)
    local data = params or {}
    data.action = action
    UiUtilty.sendNuiMessage("gameRender", data)
end

---@return boolean
local function isRendering()
    return next(renderRefs) ~= nil
end

-- The game view keeps streaming until every start has its stop; a stopped resource drops its own starts
---@param resource? string nil = this resource
function StartGameRender(resource)
    resource = resource or cache.resource
    local wasRendering = isRendering()
    renderRefs[resource] = (renderRefs[resource] or 0) + 1
    if not wasRendering then sendGameRender("startGameRender") end
end

---@param resource? string nil = this resource
function StopGameRender(resource)
    resource = resource or cache.resource
    local count = renderRefs[resource]
    if not count then return end
    renderRefs[resource] = count > 1 and count - 1 or nil
    if not isRendering() then sendGameRender("stopGameRender") end
end

RegisterNuiCallback("rawScreenshotCaptured", function(data, cb)
    cb("ok")
    if rawShotPromise then rawShotPromise:resolve(type(data) == "table" and data.data or nil) end
end)

RegisterNuiCallback("screenshotProcessed", function(data, cb)
    cb("ok")
    if processedPromise then processedPromise:resolve(type(data) == "table" and data.data or nil) end
end)

RegisterNuiCallback("subjectMeasured", function(data, cb)
    cb("ok")
    if measurePromise then measurePromise:resolve(type(data) == "table" and data.bounds or false) end
end)

RegisterNuiCallback("clipProcessed", function(data, cb)
    cb("ok")
    if clipPromise then clipPromise:resolve(type(data) == "table" and data.data or nil) end
end)

---@param p promise
---@param timeout? integer ms
---@return string?
local function awaitShot(p, timeout)
    SetTimeout(timeout or CAPTURE_TIMEOUT, function() p:resolve(nil) end)
    local dataUri = Citizen.Await(p)
    return type(dataUri) == "string" and dataUri or nil
end

-- Full frame webp of the game view; starts the game render for this shot when nothing else runs it
---@param quality? number 0.1-1.0
---@param maxWidth? number
---@param maxBytes? number file size limit, the NUI lowers the quality and then the width until it fits
---@return string? dataUri
function TakeScreenshot(quality, maxWidth, maxBytes)
    if rawShotPromise then return end
    local ownRender = not isRendering()
    if ownRender then
        StartGameRender()
        Wait(RENDER_WARMUP)
    end
    local p = promise.new()
    rawShotPromise = p
    sendGameRender("captureRawScreenshot", { quality = quality or 0.85, maxWidth = maxWidth, maxBytes = maxBytes })
    local dataUri = awaitShot(p)
    rawShotPromise = nil
    if ownRender then StopGameRender() end
    return dataUri
end

-- Green screen shot processed by the NUI (chroma key, crop, square resize, outline)
---@param fileName string
---@param options? { imageSize?: number, webpQuality?: number, outlineSize?: number, area?: { x: number, y: number, width: number, height: number } } nil fields use config.studio (webpQuality 1-100); area = pictured part of the screen (0-1), the rest is dropped
---@return string? dataUri
function TakeProcessedScreenshot(fileName, options)
    if processedPromise then return end
    local cfg = config.studio
    options = options or {}
    local p = promise.new()
    processedPromise = p
    sendGameRender("captureAndProcessScreenshot", {
        fileName = fileName,
        imageSize = options.imageSize or cfg.imageSize,
        webpQuality = (options.webpQuality or cfg.webpQuality) / 100,
        outlineSize = options.outlineSize or cfg.outlineSize,
        area = options.area,
    })
    local dataUri = awaitShot(p)
    processedPromise = nil
    return dataUri
end

-- Animated webp of the green screen subject: records `duration` ms from now, keys every frame, crops to the
-- area the subject covered in any frame and adds a soft shadow (game render must be running)
---@param fileName string
---@param options MediaClipOptions nil fields use config.clip (webpQuality 1-100)
---@return string? dataUri
function TakeProcessedClip(fileName, options)
    if clipPromise or type(options) ~= "table" then return end
    local duration = tonumber(options.duration)
    if not duration or duration <= 0 then return end
    duration = math.min(math.floor(duration), CLIP_MAX_DURATION)

    local cfg = config.clip
    local p = promise.new()
    clipPromise = p
    sendGameRender("captureProcessedClip", {
        fileName = fileName,
        duration = duration,
        fps = options.fps or cfg.fps,
        maxSize = options.maxSize or cfg.maxSize,
        webpQuality = (options.webpQuality or cfg.webpQuality) / 100,
        shadowSize = options.shadowSize or cfg.shadowSize,
        tint = options.tint,
        area = options.area,
    })
    local dataUri = awaitShot(p, duration + CLIP_PROCESS_TIMEOUT)
    clipPromise = nil
    return dataUri
end

-- Where the green screen subject is on screen right now, for cameras that frame it themselves (game render must be running)
---@param area? { x: number, y: number, width: number, height: number } only this part of the screen is looked at (0-1)
---@return { left: number, top: number, right: number, bottom: number }? screen fractions, nil = nothing found
function MeasureSubject(area)
    if measurePromise then return end
    local p = promise.new()
    measurePromise = p
    sendGameRender("measureSubject", { area = area })
    SetTimeout(CAPTURE_TIMEOUT, function() p:resolve(false) end)
    local bounds = Citizen.Await(p)
    measurePromise = nil
    return type(bounds) == "table" and bounds or nil
end

Export("StartGameRender", function() StartGameRender(GetInvokingResource()) end)
Export("StopGameRender", function() StopGameRender(GetInvokingResource()) end)
Export("TakeScreenshot", TakeScreenshot)
Export("TakeProcessedScreenshot", TakeProcessedScreenshot)
Export("TakeProcessedClip", TakeProcessedClip)
Export("MeasureSubject", MeasureSubject)

AddEventHandler("onResourceStop", function(resource)
    if resource == cache.resource or not renderRefs[resource] then return end
    renderRefs[resource] = nil
    if not isRendering() then sendGameRender("stopGameRender") end
end)
