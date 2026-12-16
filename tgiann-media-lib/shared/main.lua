---@type table<MediaCatalogKind, true>
CATALOG_KINDS = { furniture = true, shellmodel = true }

-- Catalog photos and the "server" gallery photos are files of this resource (images/), served from
-- https://cfx-nui-tgiann-property-images/images/; server.cfg: add_filesystem_permission tgiann-media-lib write tgiann-property-images
PHOTOS_RESOURCE = "tgiann-property-images"

---Yields until cb returns a non-nil value; nil when timeoutMs runs out (omit to wait forever)
---@generic T
---@param cb fun(): T?
---@param timeoutMs number?
---@return T?
function WaitFor(cb, timeoutMs)
    local ok, value = pcall(lib.waitFor, cb, nil, timeoutMs or false)
    if ok then return value end
end

---@param value string
---@param maxLength? integer
---@return string
function SanitizeMediaName(value, maxLength)
    return (tostring(value):gsub("[^%w_%-]", "_")):sub(1, maxLength or 80)
end

-- GlobalState key: { default: boolean, scripts: table<string, boolean> }, true = that storage gets AVIF
MEDIA_IMAGE_FORMATS_STATE = "tgiann-media-lib:imageFormats"

---@type table<string, string> still picture formats this resource saves and reads: extension -> content type
MediaImageTypes = { webp = "image/webp", avif = "image/avif" }
-- Formats a picture in an image pack may have: the two this resource saves, and PNG a server owner may put there
MediaStillExtensions = { "webp", "avif", "png" }

-- Format a script's new pictures are saved in: config.imageFormat where the script's storage keeps AVIF as it is (this
-- server's folders, FiveM Stats 3.4.0+), WebP everywhere else (server/storage.lua publishes which scripts)
---@param script? string resource the pictures belong to, nil = the default storage
---@return "avif"|"webp"
function MediaImageFormat(script)
    ---@type { default?: boolean, scripts?: table<string, boolean> }|any
    local formats = GlobalState[MEDIA_IMAGE_FORMATS_STATE]
    if type(formats) ~= "table" then return "webp" end
    ---@type table<string, boolean>
    local scripts = type(formats.scripts) == "table" and formats.scripts or {}
    ---@type boolean?
    local avif = formats.default
    if script and scripts[script] ~= nil then avif = scripts[script] end
    return avif == true and "avif" or "webp"
end

-- Format of a still picture file name ("x.webp" -> "webp"), nil for any other file
---@param fileName any
---@return string?
function MediaImageExtension(fileName)
    local extension = type(fileName) == "string" and fileName:match("%.(%a+)$")
    return extension and MediaImageTypes[extension] and extension or nil
end

-- Format a decoded picture really is: WebP (RIFF....WEBP) or AVIF (ISO BMFF ftyp box with an AVIF brand)
---@param binary string
---@return string?
function MediaImageFormatOf(binary)
    if #binary < 12 then return end
    if binary:sub(1, 4) == "RIFF" and binary:sub(9, 12) == "WEBP" then return "webp" end
    local brand = binary:sub(5, 8) == "ftyp" and binary:sub(9, 12)
    -- "avis" is an animated AVIF: not a still picture
    if brand == "avif" then return "avif" end
end

-- Fixed file of a catalog photo: images/<kind>_<model>.webp
---@param kind MediaCatalogKind
---@param model string
---@return string
function CatalogPhotoFile(kind, model)
    return ("%s_%s.webp"):format(kind, SanitizeMediaName(model, 120))
end

-- A photo kept as a file of the photos resource ("images/x.webp", "images/x.avif"), not an upload
---@param ref string
---@return boolean
function IsLocalMediaPhoto(ref)
    local name = ref:match("^images/([%w_%-]+%.%a+)$")
    return name ~= nil and MediaImageExtension(name) ~= nil
end

-- Format the calling script saves its new pictures in ("avif" | "webp"): name the file with it
Export("GetImageFormat", function() return MediaImageFormat(GetInvokingResource()) end)

---@param path string
---@return boolean
function IsCatalogPhotoPath(path)
    local kind = path:match("^images/(%a+)_")
    return kind ~= nil and CATALOG_KINDS[kind] == true
end

local function createLangMetatable(lang)
    if not config.langs[lang] then lang = next(config.langs) end
    config.lang = lang
    return setmetatable(config.langs[config.lang], {
        __index = function(object, k)
            local value = rawget(object, k)
            if value == nil then
                local text = ("[%s] %s"):format(k, "Missing translation")
                print(("^3[tgiann-media-lib] %s^7"):format(text))
                rawset(object, k, text)
                return text
            end
            return value
        end
    })
end

local LANG = createLangMetatable(config.lang)
local notifEvent = "tgiann-media-lib:notify"

if not IsDuplicityVersion() then
    ---@param msg string Lang key
    ---@param msgType? "primary"|"success"|"error"
    ---@param time? number
    ---@param ... any Format arguments
    function Notify(msg, msgType, time, ...)
        tgiLib.notif(t(msg, ...), msgType, time)
    end

    RegisterNetEvent(notifEvent)
    AddEventHandler(notifEvent, Notify)

    RegisterNetEvent("tgiann:changeLanguage")
    ---@param lang string
    AddEventHandler("tgiann:changeLanguage", function(lang)
        LANG = createLangMetatable(lang)
        UiUtilty.changeUiLang({
            lang = LANG,
            currentLang = config.lang,
        })
    end)
else
    -- Server: Notify(src, key, msgType, time, ...)
    ---@param ... any
    function Notify(...)
        TriggerClientEvent(notifEvent, ...)
    end
end

---@param msg string
---@param ... any
---@return string
function t(msg, ...)
    local langText = LANG[msg]
    if ... then langText = langText:format(...) end
    return langText
end

function GetLang()
    return LANG
end
