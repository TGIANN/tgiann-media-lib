UiUtilty = {}

---@param action string
---@param data any
function UiUtilty.sendNuiMessage(action, data)
    WaitFor(function() return Client.uiLoaded or nil end)
    SendNUIMessage({
        action = action,
        data = data == nil and json.null or data
    })
end

function UiUtilty.open()
    local wasFocused = Client.uiFocused
    Client.uiFocused = true
    SetNuiFocus(true, true)
    if not wasFocused then Editable.uiOpened() end
end

-- Safe to call twice: the NUI also reports uiClosed after a Lua driven close
function UiUtilty.closed()
    local wasFocused = Client.uiFocused
    Client.uiFocused = false
    SetNuiFocus(false, false)
    SetNuiFocusKeepInput(false)
    if wasFocused then Editable.uiClosed() end
end

---@param data { lang: table, currentLang: string }
function UiUtilty.changeUiLang(data)
    UiUtilty.sendNuiMessage("changeLanguage", data)
end
