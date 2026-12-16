-- Photo storage: images/ folder, FiveM Stats, Fivemanage, a Discord webhook or a custom service (configs/configStorageServer.lua). Nothing
-- about an upload is kept here: the scripts keep the URL, a Fivemanage URL holds its storage key (r2.fivemanage.com/<team>
-- /<path>/<file>, the API deletes by it), a FiveM Stats URL its file id, and only files inside a configured folder are
-- ever deleted.

local FIVEMANAGE_API = "https://api.fivemanage.com/api/v3/file"
local FIVEMANAGE_HOST = "^https://r2%.fivemanage%.com/(.+)$"
local HTTP_TIMEOUT = 60000
local FIVEM_STATS = "tgiann-fivem-stats-script"
local FIVEM_STATS_MEDIA_STATE = "tgiann-fivem-stats-script:media"
local FIVEM_STATS_FILE = "^https?://[^%s]+/f/[^%s]+$"
local FIVEM_STATS_STORE = "https://www.tgiann.com/package/tgiann-fivem-stats-scripts"
local FIVEM_STATS_WARN_MS = 30000
local DISCORD_WEBHOOK = "^https://[%w%.]*discord[%w%.]*%.%a+/api/webhooks/"
local DISCORD_CDN = "^https://[%w%.]*discord[%w%.]*%.%a+/attachments/"

---@type MediaScriptStorage
local LOCAL_STORAGE = { provider = "server", path = "" }

-- Folder of a "server" save ("<resource>/<folder>") as it is written in the config, nil when it is not usable
---@param value any
---@return string?
local function cleanFolder(value)
    if type(value) ~= "string" then return end
    local folder = value:gsub("\\", "/"):gsub("^/+", ""):gsub("/+$", "")
    if folder == "" or folder:find("%.%.") or not folder:match("^[%w_%-%./]+$") then return end
    return folder
end

-- Storage settings of one script (config.mediaStorage.scripts), the default entry for unlisted scripts
---@param resource? string
---@return MediaScriptStorage
function GetScriptStorage(resource)
    local cfg = config.mediaStorage or {}
    local entry = (resource and cfg.scripts and cfg.scripts[resource]) or cfg.default or LOCAL_STORAGE
    local provider = entry.provider
    if provider ~= "fivemstats" and provider ~= "fivemanage" and provider ~= "discord" and provider ~= "custom" then provider = "server" end
    return { provider = provider, path = type(entry.path) == "string" and entry.path or "", folder = cleanFolder(entry.folder) }
end

-- FiveM Stats keeps a still AVIF as it is from this version; an older one re-encodes it as a video and the upload fails
local FIVEM_STATS_AVIF_VERSION = "3.4.0"

-- Resources a "server" save of these scripts writes into (their picture catalogs, through SaveResourceImage); the local
-- photos of every other script go to PHOTOS_RESOURCE
local LOCAL_IMAGE_RESOURCES = { ["tgiann-clothing"] = "tgiann-clothing-images", ["tgiann-emotes"] = "tgiann-emotes-assets" }

-- Whether a resource's fxmanifest.lua serves images/<name>.<format> (its file / files entries): an image pack made
-- before AVIF lists only images/*.webp, and a file it does not list never reaches the players
---@param resource string
---@param format string
---@return boolean
function ServesImageFormat(resource, format)
    if GetResourceState(resource) == "missing" then return false end
    local probe = ("images/x.%s"):format(format)
    for i = 0, GetNumResourceMetadata(resource, "file") - 1 do
        local entry = GetResourceMetadata(resource, "file", i)
        if type(entry) == "string" then
            -- glob to pattern: ** any folders (none too), * any name part
            local pattern = entry:gsub("[%^%$%(%)%%%.%[%]%+%-%?]", "%%%0"):gsub("%*%*/?", "\1"):gsub("%*", "[^/]*"):gsub("\1", ".*")
            if probe:match("^" .. pattern .. "$") then return true end
        end
    end
    return false
end

-- Storages that keep an AVIF as it is: this server's folders when the resource written into serves AVIF, and FiveM
-- Stats (new enough). Fivemanage, Discord and custom services are not checked with AVIF yet and get WebP
---@param storage MediaScriptStorage
---@param localResource string resource a "server" save writes into
---@return boolean
local function storesAvif(storage, localResource)
    if storage.provider == "server" then return ServesImageFormat(localResource, "avif") end
    return storage.provider == "fivemstats" and lib.checkDependency(FIVEM_STATS, FIVEM_STATS_AVIF_VERSION) == true
end

-- Which storages get AVIF (shared MediaImageFormat)
---@param storage MediaScriptStorage
---@param script? string nil = the default storage
---@return boolean
local function keepsAvif(storage, script)
    return config.imageFormat == "avif" and storesAvif(storage, script and LOCAL_IMAGE_RESOURCES[script] or PHOTOS_RESOURCE)
end

-- An AVIF may only go where it is kept as it is (an AVIF taken before the settings changed, a moved local photo);
-- StoreMediaPhoto writes local photos into PHOTOS_RESOURCE
---@param storage MediaScriptStorage
---@param contentType string
---@return boolean
local function acceptsType(storage, contentType)
    return contentType ~= "image/avif" or storesAvif(storage, PHOTOS_RESOURCE)
end

do
    local scripts = {}
    for script in pairs((config.mediaStorage or {}).scripts or {}) do scripts[script] = keepsAvif(GetScriptStorage(script), script) end
    for script in pairs(LOCAL_IMAGE_RESOURCES) do
        if scripts[script] == nil then scripts[script] = keepsAvif(GetScriptStorage(script), script) end
    end
    GlobalState[MEDIA_IMAGE_FORMATS_STATE] = { default = keepsAvif(GetScriptStorage()), scripts = scripts }
end

-- Where a "server" save writes: the folder of the script (<resource>/<folder> in configStorageServer.lua), else the
-- default the caller gives
---@param storage MediaScriptStorage
---@param defaultResource string
---@param defaultFolder string folder inside the resource, "" or "<name>/"
---@return string resource
---@return string folder "" or "<name>/"
function LocalTarget(storage, defaultResource, defaultFolder)
    if not storage.folder then return defaultResource, defaultFolder end
    local resource, folder = storage.folder:match("^([^/]+)/?(.*)$")
    if not resource then return defaultResource, defaultFolder end
    return resource, folder ~= "" and folder .. "/" or ""
end

-- Every configured script with its storage, for the storage screen
---@return { resource: string, provider: MediaStorageProvider, path: string }[]
function ListScriptStorages()
    local list = {}
    for resource in pairs(config.mediaStorage and config.mediaStorage.scripts or {}) do
        local storage = GetScriptStorage(resource)
        list[#list + 1] = { resource = resource, provider = storage.provider, path = storage.path }
    end
    table.sort(list, function(a, b) return a.resource < b.resource end)
    return list
end

-- Fivemanage folders of the scripts (and the default), each once
---@return string[]
local function fivemanageFolders()
    local folders, seen = {}, {}
    local function add(storage)
        if storage.provider ~= "fivemanage" or seen[storage.path] then return end
        seen[storage.path] = true
        folders[#folders + 1] = storage.path
    end
    add(GetScriptStorage())
    for _, script in ipairs(ListScriptStorages()) do add(script) end
    return folders
end

-- Picture file names (WebP, AVIF) in images/ of the photos resource
---@return string[]
function ListLocalMediaFiles()
    local names = {}
    local root = GetResourceState(PHOTOS_RESOURCE) ~= "missing" and GetResourcePath(PHOTOS_RESOURCE)
    ---@diagnostic disable-next-line: undefined-field
    local dir = root and io.readdir(("%s/images/"):format(root))
    if not dir then return names end
    for name in dir:lines() do
        if MediaImageExtension(name) then names[#names + 1] = name end
    end
    dir:close()
    return names
end

---@param url string
---@param method string
---@param body string
---@param headers table
---@return integer status
---@return table? decoded
local function httpAwait(url, method, body, headers)
    local p = promise.new()
    local settled = false
    local function settle(status, response)
        if settled then return end
        settled = true
        p:resolve({ status = status, body = response })
    end
    PerformHttpRequest(url, function(status, response) settle(status, response) end, method, body, headers)
    SetTimeout(HTTP_TIMEOUT, function() settle(0, nil) end)
    local res = Citizen.Await(p)
    local text = type(res.body) == "string" and res.body or ""
    local decoded = text:match("^%s*[{%[]") and json.decode(text) or nil
    return res.status or 0, type(decoded) == "table" and decoded or nil
end

-- Deletes <path>/<fileName> of the Fivemanage storage (the API takes the storage key without the team part too)
---@param path string
---@param fileName string
---@return boolean
function DeleteFivemanageFile(path, fileName)
    if not IsFivemanageReady() then return false end
    local key = path ~= "" and ("%s/%s"):format(path, fileName) or fileName
    local status = httpAwait(("%s/%s"):format(FIVEMANAGE_API, key), "DELETE", "", { Authorization = config.mediaStorage.fivemanage.apiKey })
    return status == 200 or status == 404
end

-- Photos in the Fivemanage folders of the scripts (nil when no script stores on Fivemanage)
---@return integer|nil
function CountUploadedPhotos()
    local folders = fivemanageFolders()
    if #folders == 0 or not IsFivemanageReady() then return nil end
    local count = 0
    for _, path in ipairs(folders) do
        local query = ("%s?limit=1%s"):format(FIVEMANAGE_API, path ~= "" and "&path=" .. path or "")
        local status, decoded = httpAwait(query, "GET", "", { Authorization = config.mediaStorage.fivemanage.apiKey })
        if status == 200 and decoded and decoded.pagination then count = count + (tonumber(decoded.pagination.total) or 0) end
    end
    return count
end

---@return boolean
function IsFivemStatsReady()
    return GetResourceState(FIVEM_STATS) == "started"
end

-- Uploads to FiveM Stats, stored on this server and kept forever (the scripts own their photos). The file name
-- makes the URL (<public address>/f/<path>/<fileName>) and the same name replaces the file, like Fivemanage.
---@param fileName string
---@param base64 string
---@param path string folder on the FiveM Stats Media page ("" = root)
---@param contentType string
---@return string? url
local function fivemStatsUpload(fileName, base64, path, contentType)
    local file, err = exports[FIVEM_STATS]:UploadBase64(("data:%s;base64,%s"):format(contentType, base64), {
        filename = fileName,
        path = path ~= "" and path or nil,
        retentionExempt = true,
    })
    if type(file) ~= "table" or type(file.url) ~= "string" then
        print(("^1[tgiann-media-lib] FiveM Stats upload failed: %s^7"):format(tostring(err)))
        return
    end
    return file.url
end

-- Deletes <path>/<fileName> on FiveM Stats
---@param path string
---@param fileName string
---@return boolean
function DeleteFivemStatsFile(path, fileName)
    local key = path ~= "" and ("%s/%s"):format(path, fileName) or fileName
    return exports[FIVEM_STATS]:DeleteFile(key) == true
end

---@param provider MediaStorageProvider
---@return boolean
local function anyScriptUses(provider)
    if GetScriptStorage().provider == provider then return true end
    for _, script in ipairs(ListScriptStorages()) do
        if script.provider == provider then return true end
    end
    return false
end

---@return boolean
function IsFivemanageReady()
    local cfg = config.mediaStorage and config.mediaStorage.fivemanage
    return cfg ~= nil and type(cfg.apiKey) == "string" and cfg.apiKey ~= ""
end

-- Base64 upload; the API does not document the value format, a data URI is tried first and plain base64 after a 400
---@param fileName string
---@param base64 string
---@param path string folder in the Fivemanage storage ("" = root)
---@param contentType string
---@return string? url
local function fivemanageUpload(fileName, base64, path, contentType)
    if not IsFivemanageReady() then
        print("^1[tgiann-media-lib] photo upload: config.mediaStorage.fivemanage.apiKey is empty^7")
        return
    end
    local headers = { Authorization = config.mediaStorage.fivemanage.apiKey, ["Content-Type"] = "application/json" }
    local status, decoded
    for _, value in ipairs({ ("data:%s;base64,%s"):format(contentType, base64), base64 }) do
        status, decoded = httpAwait(("%s/base64"):format(FIVEMANAGE_API), "POST", json.encode({
            base64 = value,
            filename = fileName,
            path = path ~= "" and path or nil,
        }), headers)
        if status ~= 400 then break end
    end
    local data = decoded and decoded.status == "ok" and decoded.data
    if status ~= 200 or type(data) ~= "table" or type(data.url) ~= "string" then
        print(("^1[tgiann-media-lib] Fivemanage upload failed (%s): %s^7"):format(status, decoded and decoded.error or "-"))
        return
    end
    return data.url
end

---@return boolean
function IsDiscordReady()
    local cfg = config.mediaStorage and config.mediaStorage.discord
    return cfg ~= nil and type(cfg.webhook) == "string" and cfg.webhook:match(DISCORD_WEBHOOK) ~= nil
end

-- Posts the file to the Discord webhook; every upload gets a new link, which stops working after a few days
---@param fileName string
---@param base64 string
---@param contentType string
---@return string? url
local function discordUpload(fileName, base64, contentType)
    if not IsDiscordReady() then
        print("^1[tgiann-media-lib] upload: config.mediaStorage.discord.webhook is empty or not a Discord webhook^7")
        return
    end
    local p = promise.new()
    exports[cache.resource]:MediaDiscordUpload(config.mediaStorage.discord.webhook, fileName, contentType, base64, function(url, err)
        if err then print(("^1[tgiann-media-lib] Discord upload failed: %s^7"):format(tostring(err))) end
        p:resolve(url)
    end)
    local url = Citizen.Await(p)
    return type(url) == "string" and url or nil
end

-- Storage key of a Fivemanage URL ("<team>/<path>/<file>"), only for a file inside a configured folder
---@param url string
---@return string|nil
local function ownedFivemanageKey(url)
    local key = url:match(FIVEMANAGE_HOST)
    if not key then return nil end
    key = key:gsub("[%?#].*$", "")
    local inner = key:match("^[^/]+/(.+)$")
    if not inner or inner:find("%.%.") then return nil end
    for _, folder in ipairs(fivemanageFolders()) do
        if folder == "" or inner:sub(1, #folder + 1) == folder .. "/" then return key end
    end
    return nil
end

---@param url string
---@return boolean
local function fivemanageDelete(url)
    if not IsFivemanageReady() then return false end
    local key = ownedFivemanageKey(url)
    if not key then return false end
    local status, decoded = httpAwait(("%s/%s"):format(FIVEMANAGE_API, key), "DELETE", "", { Authorization = config.mediaStorage.fivemanage.apiKey })
    if status == 200 or status == 404 then return true end
    print(("^3[tgiann-media-lib] Fivemanage delete failed (%s): %s^7"):format(status, decoded and decoded.error or url))
    return false
end

-- Stores one file (its content type from the file name unless contentType says it); "server" writes images/ of the photos resource. Returns the
-- path or URL the records keep
---@param fileName string
---@param binary? string decoded file, only "server" writes it
---@param base64 string the same file as base64
---@param storage MediaScriptStorage
---@param contentType? string default: from the file name's extension (WebP or AVIF)
---@return string? ref
function StoreMediaPhoto(fileName, binary, base64, storage, contentType)
    local provider = storage.provider
    contentType = contentType or MediaImageTypes[MediaImageExtension(fileName) or "webp"]
    if not acceptsType(storage, contentType) then
        print(("^1[tgiann-media-lib] %s is AVIF, %s does not take AVIF pictures: it was not uploaded^7"):format(fileName, provider))
        return
    end
    if provider == "fivemstats" and not IsFivemStatsReady() then return end
    if provider ~= "server" then
        local url
        if provider == "fivemstats" then
            url = fivemStatsUpload(fileName, base64, storage.path, contentType)
        elseif provider == "fivemanage" then
            url = fivemanageUpload(fileName, base64, storage.path, contentType)
        elseif provider == "discord" then
            url = discordUpload(fileName, base64, contentType)
        else
            url = StorageCustom.upload(fileName, base64, storage.path, contentType)
        end
        -- Discord links carry a long signature
        if type(url) ~= "string" or not url:match("^https?://[^%s]+$") or #url > 500 then return end
        return url
    end
    local path = ("images/%s"):format(fileName)
    if not binary then return end
    if GetResourceState(PHOTOS_RESOURCE) ~= "started" then
        print(("^1[tgiann-media-lib] %s could not be saved: %s is not started^7"):format(fileName, PHOTOS_RESOURCE))
        return
    end
    if not SaveResourceFile(PHOTOS_RESOURCE, path, binary, #binary) then
        print(("^1[tgiann-media-lib] %s could not be saved into %s/images/: add 'add_filesystem_permission %s write %s' to server.cfg and let the server's user write the folder^7"):format(fileName, PHOTOS_RESOURCE, cache.resource, PHOTOS_RESOURCE))
        return
    end
    return path
end

-- Deletes a stored photo: images/ gallery files, FiveM Stats files, Fivemanage files inside a configured folder, and (custom provider)
-- whatever StorageCustom.delete accepts; catalog photos and any other URL are left alone
---@param ref string
---@return boolean deleted
function DeleteMediaPhoto(ref)
    if IsLocalMediaPhoto(ref) then
        if IsCatalogPhotoPath(ref) then return false end
        return os.remove(("%s/%s"):format(GetResourcePath(PHOTOS_RESOURCE), ref)) == true
    end
    if not ref:match("^https?://") then return false end
    -- a Discord link cannot be deleted from here, it expires by itself
    if ref:match(DISCORD_CDN) then return false end
    if ref:match(FIVEMANAGE_HOST) then return fivemanageDelete(ref) end
    if ref:match(FIVEM_STATS_FILE) and IsFivemStatsReady() and anyScriptUses("fivemstats") then
        return exports[FIVEM_STATS]:DeleteFile(ref) == true
    end
    for _, script in ipairs(ListScriptStorages()) do
        if script.provider == "custom" then return StorageCustom.delete(ref) == true end
    end
    if GetScriptStorage().provider == "custom" then return StorageCustom.delete(ref) == true end
    return false
end

local CHECK_BATCH = 100
local CHECK_TIMEOUT = 15000

-- Can this FiveM Stats answer a whole folder at once (older ones only have GetFile)
---@return boolean
local function fivemStatsListsNames()
    local api = GlobalState[FIVEM_STATS_MEDIA_STATE]
    return type(api) == "table" and api.listNamedFiles == true
end

-- Which of the files are already uploaded: the address of a file is fixed (<base><file name>), so nothing is listed or
-- kept. FiveM Stats answers its folder in one request, the others are asked by a HEAD on base..fileName, CHECK_BATCH
-- requests at a time
---@param storage MediaScriptStorage
---@param fileNames string[]
---@param base? string where the script shows its uploads (the URL without the file name)
---@return table<string, true>
function FindStoredFiles(storage, fileNames, base)
    local files = {}
    if storage.provider == "fivemstats" then
        if not IsFivemStatsReady() then return files end
        if fivemStatsListsNames() then
            local stored = exports[FIVEM_STATS]:ListNamedFiles(storage.path)
            if type(stored) ~= "table" then return files end
            for _, fileName in ipairs(fileNames) do
                if stored[fileName] then files[fileName] = true end
            end
            return files
        end
        -- Older FiveM Stats: one request per file, which takes long with many pictures
        print(("^3[tgiann-media-lib] %s is an older version, pictures are checked one by one. Update it^7"):format(FIVEM_STATS))
        for _, fileName in ipairs(fileNames) do
            local key = storage.path ~= "" and ("%s/%s"):format(storage.path, fileName) or fileName
            if exports[FIVEM_STATS]:GetFile(key) then files[fileName] = true end
        end
        return files
    end
    if type(base) ~= "string" or not base:match("^https://[^%s]+/$") then return files end

    for first = 1, #fileNames, CHECK_BATCH do
        local last = math.min(first + CHECK_BATCH - 1, #fileNames)
        local p = promise.new()
        local pending, settled = last - first + 1, false
        local function settle()
            if settled then return end
            settled = true
            p:resolve(true)
        end
        for i = first, last do
            local fileName = fileNames[i]
            PerformHttpRequest(base .. fileName, function(status)
                if status == 200 then files[fileName] = true end
                pending = pending - 1
                if pending == 0 then settle() end
            end, "HEAD")
        end
        SetTimeout(CHECK_TIMEOUT, settle)
        Citizen.Await(p)
    end
    return files
end

-- Repeats in the console until FiveM Stats runs, then stops
if anyScriptUses("fivemstats") then
    CreateThread(function()
        Wait(FIVEM_STATS_WARN_MS) -- it may start after this resource
        while not IsFivemStatsReady() do
            print(("^1[tgiann-media-lib] FiveM Stats (%s) was not found, photos cannot be saved.^7"):format(FIVEM_STATS))
            print(("^3[tgiann-media-lib] Try FiveM Stats 30 days free, then only €1.99 a month: %s^7"):format(FIVEM_STATS_STORE))
            print("^3[tgiann-media-lib] Or set another provider (\"server\", \"fivemanage\", \"custom\") in tgiann-media-lib/configs/configStorageServer.lua.^7")
            Wait(FIVEM_STATS_WARN_MS)
        end
    end)
end
