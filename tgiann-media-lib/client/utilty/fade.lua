FadeUtilty = {}

---@param time number
function FadeUtilty.fadeOut(time)
    DoScreenFadeOut(time)
    WaitFor(function() return IsScreenFadedOut() or nil end, time + 3000)
end

---@param time number
function FadeUtilty.fadeIn(time)
    DoScreenFadeIn(time)
end
