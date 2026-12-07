local BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

---@type table<integer, integer>
local decodeMap = {}
for i = 1, #BASE64_CHARS do
    decodeMap[BASE64_CHARS:byte(i)] = i - 1
end

---@param binary string
---@return string
function MediaBase64Encode(binary)
    local out = {}
    for i = 1, #binary, 3 do
        local a, b, c = binary:byte(i, i + 2)
        local n = (a << 16) | ((b or 0) << 8) | (c or 0)
        out[#out + 1] = BASE64_CHARS:sub((n >> 18) + 1, (n >> 18) + 1)
            .. BASE64_CHARS:sub(((n >> 12) & 63) + 1, ((n >> 12) & 63) + 1)
            .. (b and BASE64_CHARS:sub(((n >> 6) & 63) + 1, ((n >> 6) & 63) + 1) or "=")
            .. (c and BASE64_CHARS:sub((n & 63) + 1, (n & 63) + 1) or "=")
    end
    return table.concat(out)
end

-- Pure Lua decode on the server thread; a full frame photo can hitch for a few hundred ms (admin only)
---@param data string
---@return string? binary
function MediaBase64Decode(data)
    local out = {}
    local chunk = {}
    local buffer, bits = 0, 0
    for i = 1, #data do
        local code = data:byte(i)
        local value = decodeMap[code]
        if value then
            buffer = (buffer << 6) | value
            bits = bits + 6
            if bits >= 8 then
                bits = bits - 8
                chunk[#chunk + 1] = (buffer >> bits) & 0xFF
                buffer = buffer & ((1 << bits) - 1)
                if #chunk >= 4096 then
                    out[#out + 1] = string.char(table.unpack(chunk))
                    chunk = {}
                end
            end
        elseif code ~= 61 and code ~= 10 and code ~= 13 and code ~= 32 then
            return
        end
    end
    if #chunk > 0 then out[#out + 1] = string.char(table.unpack(chunk)) end
    return table.concat(out)
end
