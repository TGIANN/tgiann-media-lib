-- One studio session: private bucket, hidden ped, fixed time and weather, the backdrop sphere and the staged model

local CONTROL_CANCEL = 177 -- Backspace
local MODEL_TIMEOUT = 30000

---@class MediaStudio : OxClass
---@field active boolean false once finished or cancelled with Backspace
---@field returnPos vector3
---@field returnHeading number
---@field camera? integer scripted camera of the furniture shoot
---@field object? integer staged model
---@field sphere? MediaStudioSphere
---@field freecam boolean
MediaStudio = Class("MediaStudio")

function MediaStudio:constructor()
    self.active = false
    self.returnPos = GetEntityCoords(cache.ped)
    self.returnHeading = GetEntityHeading(cache.ped)
    self.camera = nil
    self.object = nil
    self.sphere = nil
    self.freecam = false
end

-- Moves the player into the studio; false when the server refused the bucket
---@return boolean
function MediaStudio:enter()
    local res = lib.callback.await("tgiann-media-lib:studio:enter", false)
    if not res or not res.ok then
        Notify(res and res.errKey or "ERR_NO_PERM", "error")
        return false
    end
    self.active = true
    FadeUtilty.fadeOut(300)
    local cfg = config.studio
    SetEntityCoordsNoOffset(cache.ped, cfg.position.x + 0.0, cfg.position.y + 0.0, cfg.position.z - 5.0, false, false, false)
    SetEntityVisible(cache.ped, false, false)
    FreezeEntityPosition(cache.ped, true)
    SetEntityCollision(cache.ped, false, true)
    SetRainLevel(0.0)
    SetWindSpeed(0.0)
    tgiLib.SetWeather(cfg.weather)
    tgiLib.FreezeTime(cfg.hour, cfg.minute)
    self:startRenderThread()
    StartGameRender()
    Wait(500)
    FadeUtilty.fadeIn(300)
    return true
end

-- Draws the backdrop every frame and watches Backspace until the session ends
function MediaStudio:startRenderThread()
    CreateThread(function()
        while self.active do
            HideHudAndRadarThisFrame()
            DisableControlAction(0, CONTROL_CANCEL, true)
            if IsDisabledControlJustPressed(0, CONTROL_CANCEL) then
                self.active = false
                break
            end
            local sphere = self.sphere
            if sphere then
                local c, size, color = sphere.center, sphere.size, sphere.color
                -- Marker 28 renders see-through, drawing it a few times makes it solid
                for _ = 1, 4 do
                    DrawMarker(28, c.x, c.y, c.z, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, size, size, size,
                        color.r, color.g, color.b, 255, false, false, 2, false,
                        ---@diagnostic disable-next-line: param-type-mismatch
                        nil, nil,
                        false)
                end
            end
            Wait(0)
        end
    end)
end

---@param model string
---@return integer? entity
function MediaStudio:spawn(model)
    self:clearObject()
    local hash = joaat(model)
    if not IsModelInCdimage(hash) then return end
    RequestModel(hash)
    if not WaitFor(function() return HasModelLoaded(hash) or nil end, MODEL_TIMEOUT) then return end
    local pos = config.studio.position
    local entity = CreateObjectNoOffset(hash, pos.x + 0.0, pos.y + 0.0, pos.z + 0.0, false, false, false)
    FreezeEntityPosition(entity, true)
    SetModelAsNoLongerNeeded(hash)
    self.object = entity
    return entity
end

function MediaStudio:clearObject()
    if self.object and DoesEntityExist(self.object) then DeleteEntity(self.object) end
    self.object = nil
end

-- Furniture: green screen sphere and a scripted camera that frames the prop by its model size
---@param model string
---@return boolean
function MediaStudio:stageProp(model)
    if not self:spawn(model) then return false end
    local cfg = config.studio
    local pos = cfg.position
    local mins, maxs = GetModelDimensions(joaat(model))
    local center = pos + (mins + maxs) * 0.5
    local radius = math.max(#(maxs - mins) * 0.5, 0.2)
    local dist = math.max((radius / math.sin(math.rad(20.0))) * cfg.cameraDistanceMultiplier, 0.8)
    self.sphere = { center = pos, size = math.max(dist * 4.0, 15.0), color = cfg.greenScreen }
    local camPos = center + vector3(dist * 0.532, -dist * 0.726, dist * 0.436)
    if not self.camera then
        self.camera = CreateCamWithParams("DEFAULT_SCRIPTED_CAMERA", camPos.x, camPos.y, camPos.z, 0.0, 0.0, 0.0, 40.0, true, 0)
        SetCamActive(self.camera, true)
        RenderScriptCams(true, false, 0, true, false)
    else
        SetCamCoord(self.camera, camPos.x, camPos.y, camPos.z)
    end
    PointCamAtCoord(self.camera, center.x, center.y, center.z)
    return true
end

-- Shell model: grey backdrop around the shell and the free camera parked at its center
---@param model string
---@return boolean
function MediaStudio:stageShell(model)
    if not self:spawn(model) then return false end
    local pos = config.studio.position
    local mins, maxs = GetModelDimensions(joaat(model))
    local size = maxs - mins
    local center = pos + (mins + maxs) * 0.5
    self.sphere = { center = center, size = math.max(math.max(size.x, size.y, size.z) * 3.0, 40.0), color = config.studio.shellBackdrop }
    local freecam = exports["tgiann-lib"]:GetFreeCam()
    if freecam then
        freecam.Function.SetCoords(center, vector3(0.0, 0.0, 0.0))
    else
        Editable.onFreecamStart()
        exports["tgiann-lib"]:CreateFreeCam({
            coords = center,
            heading = 0.0,
            pitch = 0.0,
            transition = false,
            alwaysLook = true,
        })
        self.freecam = true
    end
    return true
end

-- Vehicle: green screen sphere and a scripted camera on a front three quarter view, framed by the model size
---@param model string
---@return boolean
function MediaStudio:stageVehicle(model)
    self:clearObject()
    local hash = joaat(model)
    if not IsModelInCdimage(hash) or not IsModelAVehicle(hash) then return false end
    RequestModel(hash)
    if not WaitFor(function() return HasModelLoaded(hash) or nil end, MODEL_TIMEOUT) then return false end
    local pos = config.studio.position
    local vehicle = CreateVehicle(hash, pos.x + 0.0, pos.y + 0.0, pos.z + 0.0, 0.0, false, false)
    SetModelAsNoLongerNeeded(hash)
    if vehicle == 0 then return false end
    FreezeEntityPosition(vehicle, true)
    SetEntityCollision(vehicle, false, false)
    SetVehicleDirtLevel(vehicle, 0.0)
    SetVehicleEngineOn(vehicle, false, true, true)
    self.object = vehicle

    local cfg = config.vehicleShoot
    local mins, maxs = GetModelDimensions(hash)
    local middle = (mins + maxs) * 0.5
    local center = GetOffsetFromEntityInWorldCoords(vehicle, middle.x, middle.y, middle.z)
    local radius = math.max(#(maxs - mins) * 0.5, 0.5)
    local dist = math.max((radius / math.sin(math.rad(cfg.fov * 0.5))) * cfg.cameraDistanceMultiplier, 2.0)
    -- the vehicle faces +Y: the camera stands in front of it, to its left and a little above
    local view = vector3(-0.62, 0.72, 0.30)
    local camPos = center + view / #view * dist
    self.sphere = { center = center, size = math.max(dist * 4.0, 30.0), color = config.studio.greenScreen }
    if not self.camera then
        self.camera = CreateCamWithParams("DEFAULT_SCRIPTED_CAMERA", camPos.x, camPos.y, camPos.z, 0.0, 0.0, 0.0, cfg.fov + 0.0, true, 0)
        SetCamActive(self.camera, true)
        RenderScriptCams(true, false, 0, true, false)
    else
        SetCamCoord(self.camera, camPos.x, camPos.y, camPos.z)
        SetCamFov(self.camera, cfg.fov + 0.0)
    end
    PointCamAtCoord(self.camera, center.x, center.y, center.z)
    return true
end

-- Removes the studio and puts the player back where the session started
function MediaStudio:exit()
    self.active = false
    FadeUtilty.fadeOut(300)
    self:clearObject()
    self.sphere = nil
    if self.camera then
        RenderScriptCams(false, false, 0, true, true)
        DestroyCam(self.camera, false)
        self.camera = nil
    end
    if self.freecam and exports["tgiann-lib"]:GetFreeCam() then
        exports["tgiann-lib"]:DestroyFreeCam(0)
    end
    self.freecam = false
    StopGameRender()
    tgiLib.StartTime()
    SetEntityCoordsNoOffset(cache.ped, self.returnPos.x + 0.0, self.returnPos.y + 0.0, self.returnPos.z + 0.0, false, false, false)
    SetEntityHeading(cache.ped, self.returnHeading + 0.0)
    SetEntityVisible(cache.ped, true, false)
    FreezeEntityPosition(cache.ped, false)
    SetEntityCollision(cache.ped, true, true)
    lib.callback.await("tgiann-media-lib:studio:exit", false)
    Wait(300)
    FadeUtilty.fadeIn(300)
end

-- Resource stop: no fades or waits, just undo everything at once
function MediaStudio:abort()
    self.active = false
    self:clearObject()
    if self.camera then
        RenderScriptCams(false, false, 0, true, true)
        DestroyCam(self.camera, false)
        self.camera = nil
    end
    if self.freecam and exports["tgiann-lib"]:GetFreeCam() then
        exports["tgiann-lib"]:DestroyFreeCam(0)
    end
    DoScreenFadeIn(0)
    SetEntityCoordsNoOffset(cache.ped, self.returnPos.x + 0.0, self.returnPos.y + 0.0, self.returnPos.z + 0.0, false, false, false)
    SetEntityVisible(cache.ped, true, false)
    FreezeEntityPosition(cache.ped, false)
    SetEntityCollision(cache.ped, true, true)
end
