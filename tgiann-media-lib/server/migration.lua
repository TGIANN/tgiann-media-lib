-- Move to Fivemanage: uploads every images/ gallery photo a script with provider "fivemanage" uses (into that script's path)
-- and swaps the ref in that script's data

---@type MediaMigration
local migration = { stage = "idle", total = 0, done = 0, moved = 0, failed = 0, unused = 0 }
---@type table<number, true> admins with the storage screen open, they get every step
local watchers = {}
local migrating = false

local function pushMigration()
    for src in pairs(watchers) do TriggerClientEvent("tgiann-media-lib:Client:migrate", src, migration) end
end

---@param resource string
---@return boolean
local function movesToFivemanage(resource)
    return GetScriptStorage(resource).provider == "fivemanage"
end

-- Local gallery photos the Fivemanage scripts use (with the owners using each) and the images/ files nobody uses
---@return string[] order
---@return table<string, string[]> users ref -> owner resources
---@return integer unused
---@return table<string, true> keep refs a script that stays local also uses, their file is not deleted
local function scanLocalPhotos()
    local users, order = {}, {}
    local used, keep = {}, {}
    for resource, set in pairs(CollectOwnerRefs()) do
        local moves = movesToFivemanage(resource)
        for ref in pairs(set) do
            used[ref] = true
            if not moves then keep[ref] = true end
            if IsLocalMediaPhoto(ref) and not IsCatalogPhotoPath(ref) and moves then
                if not users[ref] then
                    users[ref] = {}
                    order[#order + 1] = ref
                end
                users[ref][#users[ref] + 1] = resource
            end
        end
    end
    table.sort(order)
    local unused = 0
    local names = ListLocalMediaFiles()
    for i = 1, #names do
        local path = ("images/%s"):format(names[i])
        if not IsCatalogPhotoPath(path) and not used[path] then unused = unused + 1 end
    end
    return order, users, unused, keep
end

---@param notifySrc number 0 = console
local function migrateToFivemanage(notifySrc)
    local function report(key, msgType, ...)
        print(("^2[tgiann-media-lib] %s^7"):format(t(key, ...)))
        if notifySrc ~= 0 then Notify(notifySrc, key, msgType, 8000, ...) end
    end
    if notifySrc ~= 0 then watchers[notifySrc] = true end

    migration = { stage = "scan", total = 0, done = 0, moved = 0, failed = 0, unused = 0 }
    pushMigration()
    local order, users, unused, keep = scanLocalPhotos()
    migration.total, migration.unused, migration.stage = #order, unused, "upload"
    pushMigration()
    report("MIGRATE_START", "primary", #order)

    local owners = GetMediaPhotoOwners()
    for i = 1, #order do
        local ref = order[i]
        migration.current = ref
        pushMigration()
        local binary = LoadResourceFile(PHOTOS_RESOURCE, ref)
        -- A photo two scripts share goes to the folder of the first one
        local storage = { provider = "fivemanage", path = GetScriptStorage(users[ref][1]).path }
        local url = binary and #binary > 0 and StoreMediaPhoto(ref:match("^images/(.+)$"), binary, MediaBase64Encode(binary), storage) or nil
        if url then
            for _, resource in ipairs(users[ref]) do
                local owner = owners[resource]
                if owner then owner.replaceRef(ref, url) end
            end
            if not keep[ref] then DeleteMediaPhoto(ref) end
            migration.moved = migration.moved + 1
        else
            migration.failed = migration.failed + 1
            print(("^1[tgiann-media-lib] photo not moved: %s^7"):format(ref))
        end
        migration.done = i
    end
    migration.current = nil
    migration.stage = "done"
    pushMigration()
    report("MIGRATE_DONE", migration.failed > 0 and "error" or "success", migration.moved, migration.failed, migration.unused)
end

---@param source number
---@return boolean started
local function startMigration(source)
    if migrating then return false end
    migrating = true
    CreateThread(function()
        migrateToFivemanage(source)
        migrating = false
    end)
    return true
end

-- The API key is set and at least one script stores on Fivemanage
---@return boolean
local function canMigrate()
    if not IsFivemanageReady() then return false end
    for _, script in ipairs(ListScriptStorages()) do
        if script.provider == "fivemanage" then return true end
    end
    return GetScriptStorage().provider == "fivemanage"
end

-- Storage screen of the photo manager: every script's storage, whether the move is offered and what is waiting; the caller gets live steps
lib.callback.register("tgiann-media-lib:migrateInfo", function(src)
    if not IsMediaAdmin(src) then return { ok = false, errKey = "ERR_NO_PERM" } end
    local scripts = ListScriptStorages()
    local uploaded = CountUploadedPhotos()
    if migrating then
        watchers[src] = true
        return { ok = true, scripts = scripts, available = true, pending = migration.total - migration.done, unused = migration.unused, uploaded = uploaded, state = migration }
    end
    local order, _, unused = scanLocalPhotos()
    if not canMigrate() then return { ok = true, scripts = scripts, available = false, pending = #order, unused = unused, uploaded = uploaded } end
    watchers[src] = true
    if migration.stage ~= "done" then migration = { stage = "idle", total = #order, done = 0, moved = 0, failed = 0, unused = unused } end
    return { ok = true, scripts = scripts, available = true, pending = #order, unused = unused, uploaded = uploaded, state = migration }
end)

lib.callback.register("tgiann-media-lib:migrateStart", function(src)
    if not IsMediaAdmin(src) then return { ok = false, errKey = "ERR_NO_PERM" } end
    if not canMigrate() then return { ok = false, errKey = "MIGRATE_NO_KEY" } end
    if not startMigration(src) then return { ok = false, errKey = "ERR_BUSY" } end
    return { ok = true }
end)

AddEventHandler("playerDropped", function()
    watchers[source] = nil
end)

lib.addCommand(config.mediaCommands.migrate, {
    help = t("COMMAND_DESC_MIGRATE"),
}, function(source)
    if source ~= 0 and not IsMediaAdmin(source) then
        Notify(source, "ERR_NO_PERM", "error")
        return
    end
    if not canMigrate() then
        if source ~= 0 then Notify(source, "MIGRATE_NO_KEY", "error") else print(("[tgiann-media-lib] %s"):format(t("MIGRATE_NO_KEY"))) end
        return
    end
    if not startMigration(source) then
        if source ~= 0 then Notify(source, "ERR_BUSY", "error") else print("[tgiann-media-lib] photo move already running") end
    end
end)
