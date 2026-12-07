---@type MediaClientState
Client = {
    uiLoaded = false,
    uiFocused = false,
    busy = false,
    lumiColor = nil,
}

local function loadUiData()
    if Client.uiLoaded then return end
    Client.uiLoaded = true
    UiUtilty.sendNuiMessage("loadUiData", {
        lang = GetLang(),
        currentLang = config.lang,
        defaultColor = Client.lumiColor or config.defaultColor,
    })
end

RegisterNuiCallback("uiLoaded", function(_, cb)
    loadUiData()
    cb("ok")
end)

RegisterNuiCallback("uiClosed", function(_, cb)
    UiUtilty.closed()
    cb("ok")
end)

RegisterNetEvent("tgiann-lumihud:setLumiHudColor")
AddEventHandler("tgiann-lumihud:setLumiHudColor", function(color)
    Client.lumiColor = color
    UiUtilty.sendNuiMessage("setLumiHudColor", color)
end)
