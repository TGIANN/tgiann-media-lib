-- Picture catalogs of other scripts saved under fixed names (tgiann-clothing pictures, tgiann-emotes previews); the calling
-- script checks its own admin before calling these exports. The storage of the calling script decides where a file goes
-- (configs/configStorageServer.lua): "server" writes <resource>/images/<fileName>, "fivemstats" / "fivemanage" / "custom"
-- upload it (the same name replaces the file). "discord" cannot keep a file under a fixed name and is refused. Nothing is kept or listed for uploads: the calling script keeps the URL it got
-- back (its folder and the file name make every other one). Only a script that passes allowRemote can show uploaded
-- files.

local MAX_BYTES = 3 * 1024 * 1024
local WRITE_TEST_FILE = "images/.tgiann-media-lib-write-test"

---@type MediaScriptStorage
local LOCAL_STORAGE = { provider = "server", path = "" }

-- A bare picture file name (no folders, WebP or AVIF); returns its format
---@param fileName any
---@return string?
local function pictureName(fileName)
    if type(fileName) ~= "string" or not fileName:match("^[%w_%-%.]+$") or fileName:find("%.%.") then return end
    return MediaImageExtension(fileName)
end

---@type table<string, true> scripts already told that they save locally
local warned = {}

---@return string
local function callingScript()
    return GetInvokingResource() or cache.resource
end

-- Storage of the calling script; a script that cannot show uploaded files keeps saving into its images/ folder
---@param script string
---@param allowRemote? boolean
---@return MediaScriptStorage
local function storageOf(script, allowRemote)
    local storage = GetScriptStorage(script)
    if storage.provider == "server" or allowRemote == true then return storage end
    if not warned[script] then
        warned[script] = true
        print(("^3[tgiann-media-lib] %s cannot show uploaded pictures yet, they are saved into its images/ folder. Set provider = \"server\" for it in configs/configStorageServer.lua^7"):format(script))
    end
    return LOCAL_STORAGE
end

---@param resource string
---@return string? path images/ folder on disk, nil when the resource is missing
local function imagesPath(resource)
    if type(resource) ~= "string" or GetResourceState(resource) == "missing" then return end
    local root = GetResourcePath(resource)
    return root and ("%s/images/"):format(root) or nil
end

-- Why pictures cannot be saved right now, or nil when they can
---@param resource string the resource whose images/ folder a local save writes
---@param allowRemote? boolean the caller can show uploaded files
---@return string? error
local function checkResourceImages(resource, allowRemote)
    local script = callingScript()
    local storage = storageOf(script, allowRemote)
    if storage.provider == "fivemanage" then
        if IsFivemanageReady() then return end
        return ("Fivemanage is selected for %s but config.mediaStorage.fivemanage.apiKey is empty (tgiann-media-lib/configs/configStorageServer.lua)"):format(script)
    end
    if storage.provider == "fivemstats" then
        if IsFivemStatsReady() then return end
        return ("FiveM Stats is selected for %s but tgiann-fivem-stats-script is not running (tgiann-media-lib/configs/configStorageServer.lua)"):format(script)
    end
    if storage.provider == "discord" then
        return ("Discord cannot keep pictures under a fixed name: choose another provider for %s (tgiann-media-lib/configs/configStorageServer.lua)"):format(script)
    end
    if storage.provider == "custom" then return end

    local path = imagesPath(resource)
    if not path then
        return ("Resource '%s' not found. Please ensure it is started before taking pictures."):format(tostring(resource))
    end
    if GetResourceState(resource) ~= "started" then
        return ("Resource '%s' is not started. Pictures are saved into it, please start it."):format(resource)
    end
    ---@diagnostic disable-next-line: undefined-field
    local dir = io.readdir(path)
    if not dir then
        return ("Folder '%s/images/' cannot be read. Create it, and add 'add_filesystem_permission %s write %s' to server.cfg"):format(resource, cache.resource, resource)
    end
    dir:close()
    -- Reading works without the permission, writing does not: try a small file
    if not SaveResourceFile(resource, WRITE_TEST_FILE, "1", 1) then
        return ("Folder '%s/images/' cannot be written. Add 'add_filesystem_permission %s write %s' to server.cfg and let the server's user write the folder (Linux: chown / chmod)"):format(resource, cache.resource, resource)
    end
    os.remove(path .. WRITE_TEST_FILE:match("[^/]+$"))
end

-- Pictures (WebP, AVIF) in <resource>/images/ (name -> true); uploads are not listed, the calling script knows its own
---@param resource string
---@return table<string, true>
local function listResourceImages(resource)
    local files = {}
    local path = imagesPath(resource)
    ---@diagnostic disable-next-line: undefined-field
    local dir = path and io.readdir(path)
    if dir then
        for name in dir:lines() do
            local extension = name:match("%.(%a+)$")
            if extension and lib.table.contains(MediaStillExtensions, extension) then files[name] = true end
        end
        dir:close()
    end
    return files
end

-- Saves one picture (base64, with or without the data URI prefix) under a fixed name; the data must be the format of the
-- name's extension (WebP or AVIF). A local save removes the same name in the other formats (PNG too), so one copy is served
---@param resource string the resource whose images/ folder a local save writes
---@param fileName string bare file name, no folders
---@param base64 string
---@param allowRemote? boolean the caller can show uploaded files (it reads the URLs from ListResourceImages)
---@return boolean saved
---@return string result saved: where the file is served (the upload's URL, or https://cfx-nui-<resource>/images/<fileName>,
---which serves after that resource restarts); not saved: why. Never a nil in between: an export drops the values
---after a nil. The same name overwrites the stored file (Fivemanage keeps one).
local function saveResourceImage(resource, fileName, base64, allowRemote)
    local format = pictureName(fileName)
    if not format then return false, ("bad file name '%s'"):format(tostring(fileName)) end
    if type(base64) ~= "string" then return false, "no image data" end

    base64 = base64:gsub("^data:image/%w+;base64,", "")
    if #base64 == 0 then return false, "no image data" end
    if #base64 > MAX_BYTES * 4 / 3 + 16 then
        return false, ("file is %d KB, the limit is %d KB"):format(math.floor(#base64 * 3 / 4 / 1024), MAX_BYTES // 1024)
    end

    local binary = MediaBase64Decode(base64)
    if not binary or MediaImageFormatOf(binary) ~= format then return false, ("data is not a %s"):format(format) end

    local script = callingScript()
    local storage = storageOf(script, allowRemote)
    if storage.provider == "discord" then return false, "Discord cannot keep pictures under a fixed name, choose another provider" end
    local stem = fileName:sub(1, -#format - 2)
    if storage.provider ~= "server" then
        local url = StoreMediaPhoto(fileName, binary, base64, storage)
        if not url then return false, ("upload to %s failed, see the lines above"):format(storage.provider) end
        -- the same name in the other format would stay, and players who saw it before would keep being shown the old
        -- one (uploads are only ever WebP or AVIF, so there is no PNG to remove)
        for other in pairs(MediaImageTypes) do
            if other ~= format then
                if storage.provider == "fivemstats" then
                    DeleteFivemStatsFile(storage.path, ("%s.%s"):format(stem, other))
                elseif storage.provider == "fivemanage" then
                    DeleteFivemanageFile(storage.path, ("%s.%s"):format(stem, other))
                end
            end
        end
        return true, url
    end

    local dir = imagesPath(resource)
    if not dir then return false, ("resource '%s' not found"):format(tostring(resource)) end
    if format ~= "webp" and not ServesImageFormat(resource, format) then
        return false, ("%s does not serve .%s pictures (its fxmanifest.lua files), update it"):format(resource, format)
    end
    if not SaveResourceFile(resource, ("images/%s"):format(fileName), binary, #binary) then
        return false, ("no write access, add 'add_filesystem_permission %s write %s' to server.cfg and restart the server"):format(cache.resource, resource)
    end
    for _, other in ipairs(MediaStillExtensions) do
        if other ~= format then os.remove(("%s%s.%s"):format(dir, stem, other)) end
    end
    return true, ("https://cfx-nui-%s/images/%s"):format(resource, fileName)
end

-- Deletes a saved picture of the calling script: in its FiveM Stats or Fivemanage folder, on its custom service
-- (url = where the script showed it), or <resource>/images/<fileName>
---@param resource string
---@param fileName string
---@param url? string
---@return boolean deleted
local function deleteResourceImage(resource, fileName, url)
    if not pictureName(fileName) then return false end
    local storage = GetScriptStorage(callingScript())
    if storage.provider == "fivemstats" then return IsFivemStatsReady() and DeleteFivemStatsFile(storage.path, fileName) end
    if storage.provider == "fivemanage" then return DeleteFivemanageFile(storage.path, fileName) end
    if storage.provider == "custom" then return type(url) == "string" and DeleteMediaPhoto(url) or false end
    local path = imagesPath(resource)
    return path ~= nil and os.remove(path .. fileName) == true
end

-- Which of these fixed name pictures of the calling script are already uploaded (its upload storage; base = where the
-- script shows them, the URL without the file name). Nothing is kept: the address of a file never changes
---@param fileNames string[]
---@param base? string
---@return table<string, true>
local function findUploadedImages(fileNames, base)
    if type(fileNames) ~= "table" then return {} end
    return FindStoredFiles(GetScriptStorage(callingScript()), fileNames, base)
end

Export("CheckResourceImages", checkResourceImages)
Export("FindUploadedImages", findUploadedImages)
Export("DeleteResourceImage", deleteResourceImage)
Export("ListResourceImages", listResourceImages)
Export("SaveResourceImage", saveResourceImage)
-- Provider of the calling script, so it can tell its admins where new pictures go
Export("GetStorageProvider", function() return GetScriptStorage(callingScript()).provider end)
