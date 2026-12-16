-- Catalog photo shoot: furniture props are shot one after another on the green screen,
-- shell models wait in the studio until the admin frames them and presses Enter

local CONTROL_TAKE = 191 -- Enter
local MAX_CAPTURE_FAILURES = 3

---@type MediaStudio?
local studio

---@param done integer
---@param total integer
---@param model string
---@param kind MediaCatalogKind
local function sendProgress(done, total, model, kind)
    UiUtilty.sendNuiMessage("shootProgress", { done = done, total = total, model = model, manual = kind == "shellmodel" })
end

---@param current integer
---@param total integer
local function showManualKeys(current, total)
    exports["tgiann-lib"]:OpenKeyHelpMenu({
        { icon = "enterKey", label = t("KEY_TAKE_PHOTO", current, total) },
        { icon = "backspaceKey", label = t("KEY_STOP_SHOOT") },
    })
end

-- Blocks until Enter (true) or Backspace (false); the free camera disables every control, so the keys are read as disabled
---@param session MediaStudio
---@return boolean
local function waitForShot(session)
    while session.active do
        DisableControlAction(0, CONTROL_TAKE, true)
        DisableControlAction(0, 201, true) -- frontend accept shares the Enter key
        if IsDisabledControlJustPressed(0, CONTROL_TAKE) then return true end
        Wait(0)
    end
    return false
end

---@param kind MediaCatalogKind
---@param mode MediaShootMode
---@param models string[]
---@param model? string
---@return string[]? queue nil when the server refused
local function buildQueue(kind, mode, models, model)
    if mode == "one" then return model and { model } or {} end
    local existing = {}
    if mode == "missing" then
        local listed = lib.callback.await("tgiann-media-lib:listCatalogPhotos", false, kind)
        if not listed or not listed.ok then
            Notify(listed and listed.errKey or "ERR_NO_PERM", "error")
            return
        end
        existing = listed.files or {}
    end
    local queue, seen = {}, {}
    for i = 1, #models do
        local item = models[i]
        if not seen[item] and IsModelInCdimage(joaat(item)) and (mode == "all" or not existing[CatalogPhotoFile(kind, item)]) then
            seen[item] = true
            queue[#queue + 1] = item
        end
    end
    return queue
end

---@param session MediaStudio
---@param model string
---@return boolean? saved nil = capture failed
local function shootFurniture(session, model)
    if not session:stageProp(model) then return false end
    Wait(config.studio.applyDelay)
    local dataUri = TakeProcessedScreenshot(CatalogPhotoFile("furniture", model))
    if not dataUri then return end
    return SaveCatalogPhoto("furniture", model, dataUri) ~= nil
end

---@param session MediaStudio
---@param model string
---@param index integer
---@param total integer
---@return boolean saved
local function shootShellModel(session, model, index, total)
    if not session:stageShell(model) then
        Notify("ERR_MODEL_MISSING", "error")
        return false
    end
    showManualKeys(index, total)
    if not waitForShot(session) then return false end
    -- catalog photos have fixed .webp names
    local dataUri = TakeScreenshot(0.85, config.studio.shellModelWidth, nil, "webp")
    local saved = dataUri and SaveCatalogPhoto("shellmodel", model, dataUri) ~= nil
    Notify(saved and "NOTIFY_PHOTO_SAVED" or "ERR_PHOTO_FAILED", saved and "success" or "error")
    return saved == true
end

-- Runs a catalog shoot: "missing" = models without a photo yet, "all" = every model, "one" = only options.model
---@param options MediaShootOptions
---@return integer saved
function ShootCatalog(options)
    if Client.busy or type(options) ~= "table" then return 0 end
    local kind = options.kind
    if not CATALOG_KINDS[kind] then return 0 end
    local mode = options.mode or "missing"
    if mode == "one" and (type(options.model) ~= "string" or not IsModelInCdimage(joaat(options.model))) then
        Notify("ERR_MODEL_MISSING", "error")
        return 0
    end
    Client.busy = true
    local queue = buildQueue(kind, mode, options.models or {}, options.model)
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
    studio = session
    if not session:enter() then
        studio = nil
        Client.busy = false
        return 0
    end

    local saved, failures, aborted = 0, 0, false
    for i = 1, #queue do
        if not session.active then break end
        local model = queue[i]
        sendProgress(i - 1, #queue, model, kind)
        if kind == "furniture" then
            local ok = shootFurniture(session, model)
            failures = ok == nil and failures + 1 or 0
            if failures >= MAX_CAPTURE_FAILURES then
                aborted = true
                break
            end
            if ok then saved = saved + 1 end
        elseif shootShellModel(session, model, i, #queue) then
            saved = saved + 1
        end
    end

    if kind == "shellmodel" then exports["tgiann-lib"]:CloseKeyHelpMenu() end
    UiUtilty.sendNuiMessage("shootProgress", nil)
    session:exit()
    studio = nil
    Client.busy = false
    if aborted then
        Notify("NOTIFY_SHOOT_ABORTED", "error")
    else
        Notify("NOTIFY_SHOOT_DONE", "success", 10000, saved, #queue, PHOTOS_RESOURCE)
    end
    return saved
end

Export("ShootCatalog", ShootCatalog)

Export("IsBusy", function()
    return Client.busy
end)

AddEventHandler("onResourceStop", function(resource)
    if resource ~= cache.resource or not studio then return end
    exports["tgiann-lib"]:CloseKeyHelpMenu()
    studio:abort()
    studio = nil
end)
