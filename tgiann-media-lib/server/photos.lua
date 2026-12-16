-- Photo uploads: catalog photos always go to images/, gallery photos to the configured storage (server/storage.lua)

local MAX_BYTES = 3 * 1024 * 1024
local NAME_MAX = 80
local MODEL_MAX = 120
local RESOURCE_MAX = 64
---@type MediaScriptStorage
local CATALOG_STORAGE = { provider = "server", path = "" }

local photoCounter = 0

-- Checks one base64 WebP or AVIF; returns the decoded file and its format
---@param base64 any
---@return string? binary
---@return string? format "webp" | "avif"
local function decodePicture(base64)
    if type(base64) ~= "string" or #base64 == 0 or #base64 > MAX_BYTES * 4 / 3 + 16 then return end
    local binary = MediaBase64Decode(base64)
    if not binary or #binary < 12 or #binary > MAX_BYTES then return end
    local format = MediaImageFormatOf(binary)
    if not format then return end
    return binary, format
end

---@param name string
---@param format string file extension
---@return string
local function uniquePhotoName(name, format)
    photoCounter = photoCounter + 1
    return ("%s_%s%s.%s"):format(SanitizeMediaName(name, NAME_MAX), os.time(), photoCounter, format)
end

lib.callback.register("tgiann-media-lib:isAdmin", function(src)
    return IsMediaAdmin(src)
end)

-- Latent upload of a gallery photo (full frame photos exceed the reliable event size); `resource` = the script
-- that took it, its storage settings decide where the photo goes
RegisterNetEvent("tgiann-media-lib:server:uploadPhoto")
AddEventHandler("tgiann-media-lib:server:uploadPhoto", function(requestId, name, base64, resource)
    local src = source
    if math.type(requestId) ~= "integer" then return end
    local binary, format = nil, nil
    if IsMediaAdmin(src) and type(name) == "string" and #name > 0 then binary, format = decodePicture(base64) end
    local storage = GetScriptStorage(type(resource) == "string" and #resource <= RESOURCE_MAX and resource or nil)
    local ref = binary and format and StoreMediaPhoto(uniquePhotoName(name, format), binary, base64, storage) or nil
    TriggerClientEvent("tgiann-media-lib:Client:photoSaved", src, requestId, ref)
end)

-- One catalog photo: images/<kind>_<model>.webp, replaced on every shot
lib.callback.register("tgiann-media-lib:saveCatalogPhoto", function(src, kind, model, base64)
    if not IsMediaAdmin(src) then return { ok = false, errKey = "ERR_NO_PERM" } end
    if not CATALOG_KINDS[kind] or type(model) ~= "string" or #model == 0 or #model > MODEL_MAX then return { ok = false, errKey = "ERR_INVALID_REQUEST" } end
    -- the file name is fixed to .webp, which housing and motel read
    local binary, format = decodePicture(base64)
    if not binary or format ~= "webp" then return { ok = false, errKey = "ERR_PHOTO_FAILED" } end
    local path = StoreMediaPhoto(CatalogPhotoFile(kind, model), binary, base64, CATALOG_STORAGE)
    if not path then return { ok = false, errKey = "ERR_PHOTO_FAILED" } end
    return { ok = true, path = path }
end)

-- Catalog photo files of one kind that already exist in images/
lib.callback.register("tgiann-media-lib:listCatalogPhotos", function(src, kind)
    if not IsMediaAdmin(src) then return { ok = false, errKey = "ERR_NO_PERM" } end
    if not CATALOG_KINDS[kind] then return { ok = false, errKey = "ERR_INVALID_REQUEST" } end
    local prefix = ("%s_"):format(kind)
    local files = {}
    local names = ListLocalMediaFiles()
    for i = 1, #names do
        if names[i]:sub(1, #prefix) == prefix then files[names[i]] = true end
    end
    return { ok = true, files = files }
end)
