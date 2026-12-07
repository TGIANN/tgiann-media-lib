-- Vehicle pictures: <model>.webp, stored where configs/configStorageServer.lua says for the script that started the
-- shoot. "server" writes the folder of its entry, tgiann-vehicle-images/images/ when it gives none (needs
-- "add_filesystem_permission tgiann-media-lib write <resource>" in server.cfg, a new file is served once that resource
-- restarts, its files { 'images/*.webp' } list is read at start); the other providers upload it (the same name replaces
-- the file). Every saved picture is announced on this server with the URL it is served from:
--   AddEventHandler("tgiann-media-lib:vehiclePhotoSaved", function(script, model, url) end)
-- (a local event only, players cannot raise it). The script shows its pictures as <url without the file name> + <model>.webp.

local MAX_BYTES = 3 * 1024 * 1024
local MAX_CHECKS = 2000
local MODEL_PATTERN = "^[%w_]+$"

-- Where a "server" save writes when the tgiann-vehicleshop entry of configStorageServer.lua gives no folder; the
-- pictures are files of that resource, served from https://cfx-nui-<resource>/<folder>
local VEHICLE_RESOURCE = "tgiann-vehicle-images"
local VEHICLE_FOLDER = "images/"

---@param storage MediaScriptStorage
---@return string? root folder of the pictures, nil when their resource is not started
local function picturesRoot(storage)
    local resource, folder = LocalTarget(storage, VEHICLE_RESOURCE, VEHICLE_FOLDER)
    if GetResourceState(resource) ~= "started" then return end
    return GetResourcePath(resource) .. "/" .. folder
end

---@param script any the resource that called ShootVehicles (sent by the shooting client)
---@return boolean
local function validScript(script)
    return type(script) == "string" and #script > 0 and #script <= 64 and GetResourceState(script) ~= "missing"
end

---Why the pictures of this storage cannot be saved now, or nil when they can
---@param storage MediaScriptStorage
---@return string? errKey
local function storageError(storage)
    if storage.provider == "fivemstats" and not IsFivemStatsReady() then return "ERR_VEHICLE_FIVEMSTATS" end
    if storage.provider == "fivemanage" and not IsFivemanageReady() then return "ERR_VEHICLE_FIVEMANAGE" end
    if storage.provider == "discord" then return "ERR_VEHICLE_DISCORD" end
    if storage.provider == "server" and not picturesRoot(storage) then return "ERR_VEHICLE_RESOURCE" end
end

---@param storage MediaScriptStorage
---@return table<string, true> files of the pictures resource (lower case name -> true)
local function localFiles(storage)
    local files = {}
    local root = picturesRoot(storage)
    ---@diagnostic disable-next-line: undefined-field
    local dir = root and io.readdir(root)
    if dir then
        for name in dir:lines() do
            if name:match("%.webp$") then files[name:lower()] = true end
        end
        dir:close()
    end
    return files
end

-- Which of the models already have a picture in the storage of the script (a local check needs no models)
lib.callback.register("tgiann-media-lib:listVehiclePhotos", function(src, script, models, base)
    if not IsMediaAdmin(src) then return { ok = false, errKey = "ERR_NO_PERM" } end
    if not validScript(script) then return { ok = false } end
    local storage = GetScriptStorage(script)
    local errKey = storageError(storage)
    if errKey then return { ok = false, errKey = errKey } end
    if storage.provider == "server" then return { ok = true, files = localFiles(storage) } end

    local fileNames = {}
    for _, model in ipairs(type(models) == "table" and models or {}) do
        if #fileNames >= MAX_CHECKS then break end
        if type(model) == "string" and #model <= 64 and model:match(MODEL_PATTERN) then fileNames[#fileNames + 1] = model:lower() .. ".webp" end
    end
    return { ok = true, files = FindStoredFiles(storage, fileNames, base), remote = true }
end)

lib.callback.register("tgiann-media-lib:saveVehiclePhoto", function(src, script, model, base64)
    if not IsMediaAdmin(src) then return { ok = false, errKey = "ERR_NO_PERM" } end
    if not validScript(script) then return { ok = false } end
    if type(model) ~= "string" or #model == 0 or #model > 64 or not model:match(MODEL_PATTERN) then return { ok = false } end
    if type(base64) ~= "string" or #base64 == 0 or #base64 > MAX_BYTES * 4 / 3 + 16 then return { ok = false } end
    local storage = GetScriptStorage(script)
    local errKey = storageError(storage)
    if errKey then return { ok = false, errKey = errKey } end

    local binary = MediaBase64Decode(base64)
    if not binary or #binary < 12 or binary:sub(1, 4) ~= "RIFF" or binary:sub(9, 12) ~= "WEBP" then return { ok = false } end
    model = model:lower()
    local fileName = ("%s.webp"):format(model)
    local url
    if storage.provider == "server" then
        local resource, folder = LocalTarget(storage, VEHICLE_RESOURCE, VEHICLE_FOLDER)
        if not SaveResourceFile(resource, folder .. fileName, binary, #binary) then return { ok = false, errKey = "ERR_VEHICLE_NO_WRITE" } end
        url = ("https://cfx-nui-%s/%s%s.webp"):format(resource, folder, model)
    else
        url = StoreMediaPhoto(fileName, binary, base64, storage)
        if not url then return { ok = false, errKey = "ERR_VEHICLE_UPLOAD" } end
    end
    TriggerEvent("tgiann-media-lib:vehiclePhotoSaved", script, model, url)
    return { ok = true, remote = storage.provider ~= "server" }
end)
