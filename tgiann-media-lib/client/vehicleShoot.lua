-- Vehicle picture shoot: every vehicle is staged on the green screen, framed by its size, cut out and saved as
-- <model>.webp where the storage config says for the calling script (tgiann-vehicle-images or an upload)

local MAX_CAPTURE_FAILURES = 3

---@param script string the resource that called ShootVehicles, its storage decides where the pictures go
---@param mode MediaShootMode
---@param models string[]
---@param model? string
---@param imageBase? string
---@return string[]? queue nil when the server refused
---@return boolean? remote the pictures are uploaded
local function buildQueue(script, mode, models, model, imageBase)
    local candidates, seen = {}, {}
    local list = mode == "one" and { model } or models
    for i = 1, #list do
        local item = type(list[i]) == "string" and list[i]:lower() or nil
        if item and not seen[item] and IsModelInCdimage(joaat(item)) and IsModelAVehicle(joaat(item)) then
            seen[item] = true
            candidates[#candidates + 1] = item
        end
    end
    -- also tells whether the storage can take pictures now
    local listed = lib.callback.await("tgiann-media-lib:listVehiclePhotos", false, script, mode == "missing" and candidates or {}, imageBase)
    if not listed or not listed.ok then
        Notify(listed and listed.errKey or "ERR_NO_PERM", "error")
        return
    end
    if mode ~= "missing" then return candidates, listed.remote end
    local existing = listed.files or {}
    local queue = {}
    for i = 1, #candidates do
        if not existing[candidates[i] .. ".webp"] then queue[#queue + 1] = candidates[i] end
    end
    return queue, listed.remote
end

---@param session MediaStudio
---@param script string
---@param model string
---@return boolean? saved nil = capture failed
local function shootVehicle(session, script, model)
    if not session:stageVehicle(model) then return false end
    Wait(config.vehicleShoot.applyDelay)
    local cfg = config.vehicleShoot
    local dataUri = TakeProcessedScreenshot(model .. ".webp", { imageSize = cfg.imageSize, webpQuality = cfg.webpQuality, outlineSize = cfg.outlineSize })
    if not dataUri then return end
    local base64 = dataUri:match("^data:image/webp;base64,(.+)$")
    if not base64 then return end
    local res = lib.callback.await("tgiann-media-lib:saveVehiclePhoto", false, script, model, base64)
    if res and res.errKey then
        Notify(res.errKey, "error")
        session.active = false
    end
    return res ~= nil and res.ok == true
end

-- Shoots vehicle pictures: "missing" = vehicles without a picture yet, "all" = every given vehicle, "one" = options.model
---@param options MediaVehicleShootOptions
---@return integer saved
function ShootVehicles(options)
    if Client.busy or type(options) ~= "table" then return 0 end
    local script = GetInvokingResource() or cache.resource
    local mode = options.mode or "missing"
    if mode == "one" and (type(options.model) ~= "string" or not IsModelInCdimage(joaat(options.model))) then
        Notify("ERR_MODEL_MISSING", "error")
        return 0
    end
    Client.busy = true
    local queue, remote = buildQueue(script, mode, type(options.models) == "table" and options.models or {}, options.model, options.imageBase)
    if not queue then
        Client.busy = false
        return 0
    end
    if #queue == 0 then
        Client.busy = false
        Notify("NOTIFY_SHOOT_UPTODATE", "success")
        return 0
    end

    local session = MediaStudio:new()
    if not session:enter() then
        Client.busy = false
        return 0
    end

    local saved, failures, aborted = 0, 0, false
    for i = 1, #queue do
        if not session.active then break end
        UiUtilty.sendNuiMessage("shootProgress", { done = i - 1, total = #queue, model = queue[i], manual = false })
        local ok = shootVehicle(session, script, queue[i])
        failures = ok == nil and failures + 1 or 0
        if failures >= MAX_CAPTURE_FAILURES then
            aborted = true
            break
        end
        if ok then saved = saved + 1 end
    end

    UiUtilty.sendNuiMessage("shootProgress", nil)
    session:exit()
    Client.busy = false
    if aborted then
        Notify("NOTIFY_SHOOT_ABORTED", "error")
    elseif saved > 0 then
        Notify(remote and "NOTIFY_VEHICLE_UPLOAD_DONE" or "NOTIFY_VEHICLE_SHOOT_DONE", "success", 10000, saved, #queue)
    end
    return saved
end

Export("ShootVehicles", ShootVehicles)
