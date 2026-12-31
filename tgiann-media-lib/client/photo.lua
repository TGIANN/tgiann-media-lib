-- Gallery photos: HUD and people hidden, the frame is encoded by the NUI, uploaded latent and stored by the server

-- on top of the time the photo itself needs to reach the server
local UPLOAD_TIMEOUT = 30000
local POOL_REFRESH_MS = 500
local MAX_PHOTO_KB = 3000 -- the server refuses photos above 3 MB

local uploadId = 0
---@type table<integer, promise>
local pendingUploads = {}
---@type table<string, integer> resource -> open subject hiding requests
local hideRefs = {}
local hiding = false

-- Every frame while hiding: own ped, every other ped (players and locals) and occupied vehicles are not drawn by this client only
local function runSubjectHiding()
    hiding = true
    CreateThread(function()
        local peds, vehicles, refreshAt = {}, {}, 0
        while next(hideRefs) do
            local now = GetGameTimer()
            if now >= refreshAt then
                refreshAt = now + POOL_REFRESH_MS
                peds = GetGamePool("CPed")
                vehicles = {}
                local pool = GetGamePool("CVehicle")
                for i = 1, #pool do
                    local vehicle = pool[i]
                    if not IsVehicleSeatFree(vehicle, -1) or GetVehicleNumberOfPassengers(vehicle) > 0 then vehicles[#vehicles + 1] = vehicle end
                end
            end
            SetPedDensityMultiplierThisFrame(0.0)
            SetScenarioPedDensityMultiplierThisFrame(0.0, 0.0)
            SetVehicleDensityMultiplierThisFrame(0.0)
            SetRandomVehicleDensityMultiplierThisFrame(0.0)
            SetLocalPlayerInvisibleLocally(true)
            SetEntityLocallyInvisible(cache.ped)
            for i = 1, #peds do
                if DoesEntityExist(peds[i]) then SetEntityLocallyInvisible(peds[i]) end
            end
            for i = 1, #vehicles do
                if DoesEntityExist(vehicles[i]) then SetEntityLocallyInvisible(vehicles[i]) end
            end
            Wait(0)
        end
        hiding = false
    end)
end

-- People stay hidden until every begin has its end; a stopped resource drops its own begins
---@param resource? string nil = this resource
function BeginSubjectHiding(resource)
    resource = resource or cache.resource
    hideRefs[resource] = (hideRefs[resource] or 0) + 1
    if not hiding then runSubjectHiding() end
end

---@param resource? string nil = this resource
function EndSubjectHiding(resource)
    resource = resource or cache.resource
    local count = hideRefs[resource]
    if not count then return end
    hideRefs[resource] = count > 1 and count - 1 or nil
end

RegisterNetEvent("tgiann-media-lib:Client:photoSaved")
AddEventHandler("tgiann-media-lib:Client:photoSaved", function(requestId, ref)
    local pending = pendingUploads[requestId]
    if not pending then return end
    pendingUploads[requestId] = nil
    pending:resolve(type(ref) == "string" and ref or false)
end)

-- Base64 of a WebP or AVIF data URI, nil for anything else
---@param dataUri any
---@return string?
local function pictureBase64(dataUri)
    if type(dataUri) ~= "string" then return end
    local extension, base64 = dataUri:match("^data:image/(%a+);base64,(.+)$")
    return extension and MediaImageTypes[extension] and base64 or nil
end

-- Uploads a WebP or AVIF data URI as a gallery photo; returns the path or URL to keep
---@param name string file name prefix, e.g. "shell_apartment1"
---@param dataUri string
---@return string? ref
function UploadPhoto(name, dataUri)
    local base64 = pictureBase64(dataUri)
    if not base64 or type(name) ~= "string" or name == "" then return end
    -- The script that asked (also through TakePhoto) picks the storage on the server
    local resource = GetInvokingResource() or cache.resource
    uploadId = uploadId + 1
    local id = uploadId
    local p = promise.new()
    pendingUploads[id] = p
    local sendMs = tgiLib.TriggerLatentServerEvent("tgiann-media-lib:server:uploadPhoto", id, name, base64, resource)
    SetTimeout(UPLOAD_TIMEOUT + sendMs, function()
        if not pendingUploads[id] then return end
        pendingUploads[id] = nil
        p:resolve(false)
    end)
    local ref = Citizen.Await(p)
    return type(ref) == "string" and ref or nil
end

-- Picture of the current view without HUD (and people with hideSubjects)
---@param options MediaTakePhotoOptions|MediaPlayerPhotoOptions
---@param format "avif"|"webp" the format the storage of the asking script keeps (MediaImageFormat)
---@return string? dataUri
---@return MediaPhotoFailure? reason why there is no picture
local function captureView(options, format)
    local cfg = config.photo
    local hud = true
    CreateThread(function()
        while hud do
            HideHudAndRadarThisFrame()
            Wait(0)
        end
    end)
    if options.hideSubjects then BeginSubjectHiding() end
    Wait(100)
    local maxBytes = math.floor(math.min(math.max(tonumber(options.maxSizeKb) or cfg.maxSizeKb, 100), MAX_PHOTO_KB) * 1024)
    local quality = math.min(math.max(tonumber(options.quality) or cfg.quality, 1), 100) / 100
    -- HUD and hidden people come back once the frame is held (the encode can take seconds), and in any case when the
    -- shot ends: no shot at all when another one is running
    local function restore()
        if not hud then return end
        hud = false
        if options.hideSubjects then EndSubjectHiding() end
    end
    local dataUri, reason = TakeScreenshot(quality, tonumber(options.width) or cfg.width, maxBytes, format, restore)
    restore()
    return dataUri, reason
end

-- Captures the current view without HUD (and people with hideSubjects), plays the camera feedback and uploads it
---@param name string file name prefix, e.g. "shell_apartment1"
---@param options? MediaTakePhotoOptions
---@return string? ref path or URL to keep in your data
---@return string? dataUri the photo itself, show it until the next restart
function TakePhoto(name, options)
    local dataUri = captureView(options or {}, MediaImageFormat(GetInvokingResource() or cache.resource))
    -- Camera feedback after the frame is taken, so the flash never ends up in the photo
    if dataUri then
        PlaySoundFrontend(-1, "Camera_Shoot", "Phone_Soundset_Franklin", true)
        UiUtilty.sendNuiMessage("photoFlash", { stage = "shot" })
    end
    local ref = dataUri and UploadPhoto(name, dataUri) or nil
    UiUtilty.sendNuiMessage("photoFlash", { stage = ref and "saved" or "failed", dataUri = ref and dataUri or nil })
    if not ref then
        Notify("ERR_PHOTO_FAILED", "error")
    elseif IsLocalMediaPhoto(ref) then
        -- a file of the photos resource: the other players get it after a restart
        Notify("NOTIFY_PHOTO_RESTART", "success", 10000, PHOTOS_RESOURCE)
    end
    return ref, ref and dataUri or nil
end

-- Saves a catalog photo (images/<kind>_<model>.webp, replaced on every save); returns its path
---@param kind MediaCatalogKind
---@param model string
---@param dataUri string
---@return string? path
function SaveCatalogPhoto(kind, model, dataUri)
    local base64 = pictureBase64(dataUri)
    if not base64 then return end
    local res = lib.callback.await("tgiann-media-lib:saveCatalogPhoto", false, kind, model, base64)
    if not res or not res.ok then return end
    UiUtilty.sendNuiMessage("catalogPhotoLocal", { path = res.path, dataUri = dataUri })
    return res.path
end

-- A server script asked for a photo of this player's view (TakePlayerPhoto); the answer is sent even when it failed
RegisterNetEvent("tgiann-media-lib:client:takePlayerPhoto")
AddEventHandler("tgiann-media-lib:client:takePlayerPhoto", function(token, options, format)
    local dataUri, reason = captureView(type(options) == "table" and options or {}, format == "avif" and "avif" or "webp")
    local base64 = pictureBase64(dataUri)
    if not base64 then
        TriggerServerEvent("tgiann-media-lib:server:playerPhoto", token, false, reason or "encode")
        return
    end
    -- tells the server the picture was made, so a lost upload is not taken for a game that never answered
    TriggerServerEvent("tgiann-media-lib:server:playerPhotoTaken", token)
    tgiLib.TriggerLatentServerEvent("tgiann-media-lib:server:playerPhoto", token, base64)
end)

Export("BeginSubjectHiding", function() BeginSubjectHiding(GetInvokingResource()) end)
Export("EndSubjectHiding", function() EndSubjectHiding(GetInvokingResource()) end)
Export("UploadPhoto", UploadPhoto)
Export("TakePhoto", TakePhoto)
Export("SaveCatalogPhoto", SaveCatalogPhoto)

AddEventHandler("onResourceStop", function(resource)
    if resource == cache.resource then return end
    hideRefs[resource] = nil
end)
