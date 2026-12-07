-- Studio shoots run in a private routing bucket so nobody sees the staged props

local STUDIO_BUCKET_BASE = 61000

---@type table<number, integer> src -> bucket to return to
local studios = {}

-- Moves a player into their private studio bucket; the caller checks the permission
---@param src number
---@return boolean ok
---@return string? errKey
function EnterMediaStudio(src)
    if studios[src] then return false, "ERR_BUSY" end
    studios[src] = GetPlayerRoutingBucket(tostring(src))
    exports["tgiann-lib"]:setPlayerRoutingBucket(src, STUDIO_BUCKET_BASE + src)
    return true
end

-- Returns a player to the bucket they had before EnterMediaStudio
---@param src number
function ExitMediaStudio(src)
    local bucket = studios[src]
    if not bucket then return end
    studios[src] = nil
    exports["tgiann-lib"]:setPlayerRoutingBucket(src, bucket)
end

lib.callback.register("tgiann-media-lib:studio:enter", function(src)
    if not IsMediaAdmin(src) then return { ok = false, errKey = "ERR_NO_PERM" } end
    local ok, errKey = EnterMediaStudio(src)
    return { ok = ok, errKey = errKey }
end)

lib.callback.register("tgiann-media-lib:studio:exit", function(src)
    ExitMediaStudio(src)
    return { ok = true }
end)

-- Other resources that shoot their own catalog (tgiann-clothing) check their admin first, then call these
Export("EnterStudio", EnterMediaStudio)
Export("ExitStudio", ExitMediaStudio)

AddEventHandler("playerDropped", function()
    studios[source] = nil
end)

AddEventHandler("onResourceStop", function(resource)
    if resource ~= cache.resource then return end
    for src, bucket in pairs(studios) do
        exports["tgiann-lib"]:setPlayerRoutingBucket(src, bucket)
    end
end)
