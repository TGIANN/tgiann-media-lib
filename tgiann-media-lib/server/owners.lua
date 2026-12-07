-- Scripts that keep photo refs in their own data register here, so a photo is deleted only when no script uses it
-- and the move to Fivemanage can swap the refs everywhere

---@type table<string, MediaPhotoOwner> resource -> handlers
local owners = {}

---@return table<string, MediaPhotoOwner>
function GetMediaPhotoOwners()
    return owners
end

-- Every ref each owner uses, as a set per owner resource
---@return table<string, table<string, true>>
function CollectOwnerRefs()
    local out = {}
    for resource, owner in pairs(owners) do
        local set = {}
        local refs = owner.getRefs()
        if type(refs) == "table" then
            for i = 1, #refs do
                if type(refs[i]) == "string" then set[refs[i]] = true end
            end
        end
        out[resource] = set
    end
    return out
end

---@param ref string
---@return boolean
local function isPhotoReferenced(ref)
    for _, set in pairs(CollectOwnerRefs()) do
        if set[ref] then return true end
    end
    return false
end

-- Registers the calling resource as a photo owner; call it again after tgiann-media-lib restarts
---@param handlers MediaPhotoOwner
Export("RegisterPhotoOwner", function(handlers)
    local resource = GetInvokingResource()
    if not resource or type(handlers) ~= "table" or not handlers.getRefs or not handlers.replaceRef then return false end
    owners[resource] = handlers
    return true
end)

-- Deletes the given photos that no registered script uses anymore (runs in its own thread)
---@param refs string[]
Export("ReleasePhotos", function(refs)
    if type(refs) ~= "table" or #refs == 0 then return end
    CreateThread(function()
        for i = 1, #refs do
            local ref = refs[i]
            if type(ref) == "string" and not isPhotoReferenced(ref) then DeleteMediaPhoto(ref) end
        end
    end)
end)

AddEventHandler("onResourceStop", function(resource)
    owners[resource] = nil
end)
