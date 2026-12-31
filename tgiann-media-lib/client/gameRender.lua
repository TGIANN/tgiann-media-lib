-- NUI GameRender bridge: the NUI streams the game view into a hidden canvas and encodes frames from it

local CAPTURE_TIMEOUT = 10000
-- A full screen AVIF takes 2-3 s per encode and may be made smaller twice to fit its size limit
local RAW_CAPTURE_TIMEOUT = 20000
local CLIP_PROCESS_TIMEOUT = 60000
local CLIP_MAX_DURATION = 10000
local RENDER_WARMUP = 300

---@type table<string, integer> resource -> open game render requests
local renderRefs = {}
---@class MediaShotRequest
---@field id integer sent to the NUI and back: a late answer of an older request is dropped
---@field p promise resolves with the NUI's answer table, nil on timeout
---@field onFrozen? fun() runs once, when the NUI holds the frame (or at the end when it never did)

local shotId = 0
---@type MediaShotRequest?
local rawShot
---@type MediaShotRequest?
local processedShot

---@param onFrozen? fun()
---@return MediaShotRequest
local function newShot(onFrozen)
    shotId = shotId + 1
    return { id = shotId, p = promise.new(), onFrozen = onFrozen }
end

---@param shot MediaShotRequest
---@param data any
---@return boolean
local function answers(shot, data)
    return type(data) == "table" and data.requestId == shot.id
end

---@param shot MediaShotRequest
local function release(shot)
    local onFrozen = shot.onFrozen
    shot.onFrozen = nil
    if onFrozen then onFrozen() end
end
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

RegisterNuiCallback("rawFrameFrozen", function(data, cb)
    cb("ok")
    local shot = rawShot
    if shot and answers(shot, data) then release(shot) end
end)

RegisterNuiCallback("rawScreenshotCaptured", function(data, cb)
    cb("ok")
    local shot = rawShot
    if shot and answers(shot, data) then shot.p:resolve(data) end
end)

RegisterNuiCallback("screenshotProcessed", function(data, cb)
    cb("ok")
    local shot = processedShot
    if shot and answers(shot, data) then shot.p:resolve(data) end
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
---@return table? answer the NUI's answer, nil on timeout
local function awaitShot(p, timeout)
    SetTimeout(timeout or CAPTURE_TIMEOUT, function() p:resolve(nil) end)
    local answer = Citizen.Await(p)
    return type(answer) == "table" and answer or nil
end

-- Encoding of a still picture for the NUI: format plus the AVIF settings
---@param format string "webp" | "avif"
---@return { format: string, avifQuality: number, avifSpeed: integer }
local function stillEncoding(format)
    local avif = config.avif or {}
    return {
        format = format,
        avifQuality = math.min(math.max(tonumber(avif.quality) or 60, 1), 100),
        avifSpeed = math.min(math.max(math.floor(tonumber(avif.speed) or 6), 0), 10),
    }
end

-- Full frame picture of the game view (format: the one the calling script saves in when not given); starts the game
-- render for this shot when nothing else runs it
---@param quality? number 0.1-1.0, WebP only (AVIF uses config.avif)
---@param maxWidth? number
---@param maxBytes? number file size limit, the NUI lowers the quality and then the width until it fits
---@param format? "avif"|"webp"
---@param onFrozen? fun() runs as soon as the frame is held, before the encode: give the game back what was hidden for it
---@return string? dataUri
---@return MediaPhotoFailure? reason why there is no picture
function TakeScreenshot(quality, maxWidth, maxBytes, format, onFrozen)
    if rawShot then return nil, "busy" end
    local ownRender = not isRendering()
    -- taken before the warm-up wait, so a second caller in that window sees the bridge busy
    local shot = newShot(function()
        if ownRender then StopGameRender() end
        if onFrozen then onFrozen() end
    end)
    rawShot = shot
    if ownRender then
        StartGameRender()
        Wait(RENDER_WARMUP)
    end
    sendGameRender("captureRawScreenshot", {
        requestId = shot.id,
        timeoutMs = RAW_CAPTURE_TIMEOUT,
        quality = quality or 0.85,
        maxWidth = maxWidth,
        maxBytes = maxBytes,
        encoding = stillEncoding(MediaImageTypes[format] and format or MediaImageFormat(GetInvokingResource())),
    })
    local answer = awaitShot(shot.p, RAW_CAPTURE_TIMEOUT)
    rawShot = nil
    local frozen = shot.onFrozen == nil -- the page held the frame, what failed came after
    release(shot)
    if answer and type(answer.data) == "string" then return answer.data end
    return nil, frozen and "encode" or "noPicture"
end

-- Green screen shot processed by the NUI (chroma key, crop, square resize, outline), encoded in the format of the
-- file name's extension (WebP for any other name)
---@param fileName string
---@param options? { imageSize?: number, webpQuality?: number, outlineSize?: number, area?: { x: number, y: number, width: number, height: number } } nil fields use config.studio (webpQuality 1-100); area = pictured part of the screen (0-1), the rest is dropped
---@return string|false dataUri false when there is no picture (an export drops every value after a nil, so never nil)
---@return "empty"|"failed"|nil reason no picture: "empty" = nothing on the green screen, "failed" = it could not be made
function TakeProcessedScreenshot(fileName, options)
    if processedShot then return false, "failed" end
    local cfg = config.studio
    options = options or {}
    local shot = newShot()
    processedShot = shot
    sendGameRender("captureAndProcessScreenshot", {
        requestId = shot.id,
        fileName = fileName,
        imageSize = options.imageSize or cfg.imageSize,
        webpQuality = (options.webpQuality or cfg.webpQuality) / 100,
        outlineSize = options.outlineSize or cfg.outlineSize,
        area = options.area,
        encoding = stillEncoding(MediaImageExtension(fileName) or "webp"),
    })
    local answer = awaitShot(shot.p)
    processedShot = nil
    if answer and type(answer.data) == "string" then return answer.data end
    return false, answer and answer.reason == "empty" and "empty" or "failed"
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
