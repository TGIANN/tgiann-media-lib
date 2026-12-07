-- Photo manager: catalog photo grids with the studio shoot and the storage screen (move to Fivemanage)

---@type MediaManagerSession?
local session

-- NUI form of the catalogs: labels as given, missing = the model is not streamed on this client
---@param catalogs MediaManagerCatalog[]
---@return table[]
local function toNuiCatalogs(catalogs)
    local out = {}
    for i = 1, #catalogs do
        local catalog = catalogs[i]
        if CATALOG_KINDS[catalog.kind] then
            local categories = {}
            for j = 1, #(catalog.categories or {}) do
                local category = catalog.categories[j]
                local items = {}
                for k = 1, #(category.items or {}) do
                    local item = category.items[k]
                    items[#items + 1] = {
                        model = item.model,
                        label = item.label or item.model,
                        missing = not IsModelInCdimage(joaat(item.model)) or nil,
                    }
                end
                categories[#categories + 1] = { key = tostring(category.key or j), label = category.label or tostring(category.key or j), items = items }
            end
            out[#out + 1] = { kind = catalog.kind, label = catalog.label, categories = categories }
        end
    end
    return out
end

---@param kind MediaCatalogKind
---@return string[]
local function catalogModels(kind)
    local models = {}
    for _, catalog in ipairs(session and session.catalogs or {}) do
        if catalog.kind == kind then
            for _, category in ipairs(catalog.categories or {}) do
                for _, item in ipairs(category.items or {}) do models[#models + 1] = item.model end
            end
        end
    end
    return models
end

---@param callOnClose boolean
local function closeManager(callOnClose)
    local current = session
    if not current then return end
    session = nil
    UiUtilty.sendNuiMessage("managerClose")
    UiUtilty.closed()
    if callOnClose and current.onClose and GetResourceState(current.resource) == "started" then current.onClose() end
end

-- Opens the photo manager; onClose runs when the admin closes it (reopen your own panel there)
---@param options MediaManagerOptions
---@return boolean opened
function OpenPhotoManager(options)
    if session or Client.busy or type(options) ~= "table" then return false end
    if not lib.callback.await("tgiann-media-lib:isAdmin", false) then
        Notify("ERR_NO_PERM", "error")
        return false
    end
    session = {
        resource = GetInvokingResource() or cache.resource,
        catalogs = type(options.catalogs) == "table" and options.catalogs or {},
        onClose = options.onClose,
    }
    UiUtilty.open()
    UiUtilty.sendNuiMessage("managerOpen", {
        title = options.title,
        catalogs = toNuiCatalogs(session.catalogs),
    })
    return true
end

Export("OpenPhotoManager", OpenPhotoManager)

Export("ClosePhotoManager", function()
    closeManager(false)
end)

RegisterNuiCallback("managerClose", function(_, cb)
    cb("ok")
    closeManager(true)
end)

RegisterNuiCallback("managerListPhotos", function(data, cb)
    if type(data) ~= "table" or not CATALOG_KINDS[data.kind] then
        cb({ ok = false, errKey = "ERR_INVALID_REQUEST" })
        return
    end
    cb(lib.callback.await("tgiann-media-lib:listCatalogPhotos", false, data.kind) or { ok = false })
end)

-- The manager hides while the studio runs and comes back with the fresh photos
RegisterNuiCallback("managerShoot", function(data, cb)
    if not session or type(data) ~= "table" or not CATALOG_KINDS[data.kind] or (data.mode ~= "missing" and data.mode ~= "all" and data.mode ~= "one") then
        cb({ ok = false, errKey = "ERR_INVALID_REQUEST" })
        return
    end
    if data.mode == "one" and type(data.model) ~= "string" then
        cb({ ok = false, errKey = "ERR_INVALID_REQUEST" })
        return
    end
    cb({ ok = true })
    CreateThread(function()
        UiUtilty.sendNuiMessage("managerHidden", true)
        UiUtilty.closed()
        ShootCatalog({ kind = data.kind, mode = data.mode, model = data.model, models = catalogModels(data.kind) })
        if not session then return end
        UiUtilty.open()
        UiUtilty.sendNuiMessage("managerHidden", false)
    end)
end)

RegisterNuiCallback("managerMigrateInfo", function(_, cb)
    cb(lib.callback.await("tgiann-media-lib:migrateInfo", false) or { ok = false })
end)

RegisterNuiCallback("managerMigrateStart", function(_, cb)
    cb(lib.callback.await("tgiann-media-lib:migrateStart", false) or { ok = false })
end)

RegisterNetEvent("tgiann-media-lib:Client:migrate")
AddEventHandler("tgiann-media-lib:Client:migrate", function(state)
    UiUtilty.sendNuiMessage("migrateState", state)
end)

AddEventHandler("onResourceStop", function(resource)
    if not session then return end
    if resource == cache.resource then
        UiUtilty.closed()
    elseif resource == session.resource then
        closeManager(false)
    end
end)
