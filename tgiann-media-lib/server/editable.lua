-- Who can use the photo tools (take, upload, shoot, move to Fivemanage); change it for your own admin system
---@param src number
---@return boolean
function IsMediaAdmin(src)
    return IsPlayerAceAllowed(tostring(src), config.admin.ace)
end
