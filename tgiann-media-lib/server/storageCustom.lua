-- provider = "custom" in configs/configStorageServer.lua: photos are sent to your own service through the two functions below
-- Every other setting of your service lives in this file; only the folder comes from the config (path of the script)
-- The example uses the tgiann-site-api media service (exports UploadMedia / DeleteMedia), replace it with your own

StorageCustom = {}

-- Uploads one file (photo, video, recording); returns the public https URL players load. Nothing else is kept: delete()
-- gets this URL back
---@param fileName string e.g. "shell_apartment1_17906431571.webp"
---@param base64 string base64 of the file, without the "data:" prefix
---@param folder string path of the script in config.mediaStorage ("" = root)
---@param mime string e.g. "image/webp", "image/jpeg", "video/webm", "application/json"
---@return string? url
function StorageCustom.upload(fileName, base64, folder, mime)
    if GetResourceState("tgiann-site-api") ~= "started" then
        print("^1[tgiann-media-lib] upload: tgiann-site-api is not started^7")
        return
    end
    local ok, item, err = exports["tgiann-site-api"]:UploadMedia({
        dataBase64 = base64,
        mime = mime,
        filename = fileName,
        folder = folder,
    })
    if not ok or type(item) ~= "table" or type(item.url) ~= "string" then
        print(("^1[tgiann-media-lib] photo upload failed: %s^7"):format(tostring(err)))
        return
    end
    return item.url
end

-- Deletes a photo once no script uses it anymore. It gets every such URL that is not a Fivemanage or images/ file,
-- so delete only the ones of your service
---@param url string
---@return boolean deleted
function StorageCustom.delete(url)
    if GetResourceState("tgiann-site-api") ~= "started" then return false end
    local path = url:match("^https?://[^/]+/(.+)$")
    if not path then return false end
    local ok, err = exports["tgiann-site-api"]:DeleteMedia({ path = path })
    if not ok then print(("^3[tgiann-media-lib] photo delete failed: %s (%s)^7"):format(url, tostring(err))) end
    return ok == true
end
