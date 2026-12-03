import { formatHour, robloxLighting } from '../model/dayCycle';
import type { SkyProject } from '../model/schema';
import { ROBLOX_FACES, faceFileName } from './faces';
import { driftSpeed, luaNumber, robloxWeather } from './robloxExtras';
import type { SwitchMode } from './robloxExtras';

export interface CyclePhase {
  hour: number;
  name: string;
  folder: string;
}

/** What the LocalScript does at runtime besides swapping skies and blending Lighting. */
export interface CycleRuntime {
  /** Turn the sky slowly around the vertical axis. */
  drift: boolean;
  /** Keep Roblox's Atmosphere colors in step with the hour; Roblox draws the clouds. */
  weather: boolean;
  /** How the swap from one sky to the next is hidden. */
  switchMode: SwitchMode;
}

export const DEFAULT_RUNTIME: CycleRuntime = { drift: false, weather: false, switchMode: 'cut' };

const LIGHTING_STEPS = 48;

/** A LocalScript that swaps the exported skies and blends Lighting as Lighting.ClockTime changes. */
export function dayCycleScript(
  project: SkyProject, phases: readonly CyclePhase[], bakedSun: boolean, runtime: CycleRuntime = DEFAULT_RUNTIME,
) {
  const { latitude, sunriseAzimuth } = project.dayCycle;
  const { drift, weather, switchMode } = runtime;
  const dome = switchMode === 'dome';
  const atmosphereKeys = weather || switchMode === 'haze';
  const phaseEntries = phases.map((phase) => {
    const faces = ROBLOX_FACES.map((face) => `            ${face.property} = "", -- ${phase.folder}/${faceFileName(face)}`).join('\n');
    return `    {
        name = "${phase.name}", hour = ${luaNumber(phase.hour)}, -- ${formatHour(phase.hour)}
        sky = {
${faces}
        },${dome ? `\n        dome = "", -- ${phase.folder}/panorama.png` : ''}
    },`;
  }).join('\n');
  const lightingEntries = Array.from({ length: LIGHTING_STEPS }, (_, index) => {
    const hour = (index * 24) / LIGHTING_STEPS;
    const values = robloxLighting(project, hour);
    const atmosphere = atmosphereKeys ? robloxWeather(project, hour).atmosphere : undefined;
    const extra = atmosphere ? `, AtmosphereColor = "${atmosphere.color}", AtmosphereDecay = "${atmosphere.decay}"` : '';
    return `    { hour = ${luaNumber(values.hour)}, Brightness = ${luaNumber(values.brightness)}, Ambient = "${values.ambient}", OutdoorAmbient = "${values.outdoorAmbient}", ColorShift_Top = "${values.colorShiftTop}", FogColor = "${values.fogColor}"${extra} },`;
  }).join('\n');
  const start = robloxWeather(project);
  const colorProperties = ['Ambient', 'OutdoorAmbient', 'ColorShift_Top', 'FogColor', ...(atmosphereKeys ? ['AtmosphereColor', 'AtmosphereDecay'] : [])]
    .map((property) => `"${property}"`).join(', ');

  return `-- Aether day/night cycle for "${project.title.replace(/[\\"\n]/g, '')}".
-- Put this LocalScript in StarterPlayer > StarterPlayerScripts. It reads
-- Lighting.ClockTime, so advance ClockTime from a server Script and every
-- client follows. Fill in the image asset ID for every ${dome ? 'face and panorama' : 'face'} first.

local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")
local ContentProvider = game:GetService("ContentProvider")${dome ? '\nlocal ReplicatedStorage = game:GetService("ReplicatedStorage")' : ''}

-- The sun is ${bakedSun ? 'painted into the sky images, so Roblox\'s own sun and moon are hidden' : 'left to Roblox, which draws its own sun and moon over the sky'}.
local BAKED_SUN = ${bakedSun}
-- The sky images were rendered for this latitude and sunrise direction.
local LATITUDE = ${luaNumber(latitude)}
local SUNRISE_AZIMUTH = ${luaNumber(sunriseAzimuth)}
-- Set to false to keep Lighting colors and brightness under your own control.
local BLEND_LIGHTING = true
-- Degrees per second the sky turns around the vertical axis, so painted clouds
-- drift. Painted sun glow turns with it. 0 keeps the sky still.
local DRIFT_SPEED = ${drift ? luaNumber(driftSpeed(project)) : '0'}
-- Roblox draws the clouds${weather ? ' (Terrain.Clouds) and this script tints Lighting.Atmosphere by the hour' : ': off, the clouds are painted into the sky'}.
local ROBLOX_WEATHER = ${weather}
-- How a sky swap is hidden: "cut" swaps at once, "haze" swaps behind a brief
-- rise of Atmosphere haze, "dome" fades the old sky out on a dome mesh.
local SWITCH_MODE = "${switchMode}"
local VEIL_SECONDS = 2.4
local VEIL_HAZE = 4
local VEIL_DENSITY = 0.35
local DOME_FADE_SECONDS = 6
-- Must stay inside the camera's view distance and below 1024 (parts are at most 2048 studs).
local DOME_RADIUS = 1000

local phases = {
${phaseEntries}
}

-- Lighting keyframes every ${24 / LIGHTING_STEPS * 60} minutes. Colors are hex strings.
local lightingKeys = {
${lightingEntries}
}

local contentIds = {}
local function assetId(id, label)
    assert(string.match(id, "^%d+$"), "Set the numeric image asset ID for " .. label)
    local content = "rbxassetid://" .. id
    table.insert(contentIds, content)
    return content
end
for _, phase in ipairs(phases) do
    for property, id in pairs(phase.sky) do
        phase.sky[property] = assetId(id, phase.name .. " " .. property)
    end
    if SWITCH_MODE == "dome" then
        phase.dome = assetId(phase.dome or "", phase.name .. " panorama")
    end
end
for _, key in ipairs(lightingKeys) do
    for _, property in ipairs({ ${colorProperties} }) do
        if key[property] then key[property] = Color3.fromHex(key[property]) end
    end
end

local sky = Lighting:FindFirstChildOfClass("Sky") or Instance.new("Sky")
sky.CelestialBodiesShown = not BAKED_SUN
sky.StarCount = 0
sky.SkyboxOrientation = Vector3.zero
sky.Parent = Lighting
Lighting.GeographicLatitude = LATITUDE

-- Clouds and Atmosphere belong in the place (run roblox_weather_setup.lua) so
-- server Scripts can change the weather. Without them, this client makes its own.
local atmosphere = Lighting:FindFirstChildOfClass("Atmosphere")
local BLEND_ATMOSPHERE = ROBLOX_WEATHER
if ROBLOX_WEATHER then
    local terrain = workspace:FindFirstChildOfClass("Terrain")
    if not terrain:FindFirstChildOfClass("Clouds") then
        warn("Aether: no Clouds under Terrain. Run roblox_weather_setup.lua in the Command Bar so the server can change the weather.")
        local clouds = Instance.new("Clouds")
        clouds.Cover = ${luaNumber(start.clouds.cover)}
        clouds.Density = ${luaNumber(start.clouds.density)}
        clouds.Color = Color3.fromHex("${start.clouds.color}")
        clouds.Enabled = ${start.clouds.enabled}
        clouds.Parent = terrain
    end
end
if not atmosphere and (ROBLOX_WEATHER or SWITCH_MODE == "haze") then
    atmosphere = Instance.new("Atmosphere")
    atmosphere.Density = ${weather ? luaNumber(start.atmosphere.density) : '0'}
    atmosphere.Offset = ${weather ? luaNumber(start.atmosphere.offset) : '0'}
    atmosphere.Glare = ${weather ? luaNumber(start.atmosphere.glare) : '0'}
    atmosphere.Haze = ${weather ? luaNumber(start.atmosphere.haze) : '0'}
    atmosphere.Parent = Lighting
    BLEND_ATMOSPHERE = true
end

local domeTemplate = nil
if SWITCH_MODE == "dome" then
    domeTemplate = ReplicatedStorage:FindFirstChild("AetherSkyDome")
    if not (domeTemplate and domeTemplate:IsA("MeshPart")) then
        warn("Aether: import AetherSkyDome.obj as a MeshPart named AetherSkyDome in ReplicatedStorage. Sky swaps will cut until then.")
        domeTemplate = nil
    end
end

-- Load every image up front so a phase change does not show a blank sky.
task.spawn(function()
    local images = {}
    for _, id in ipairs(contentIds) do
        local image = Instance.new("Decal")
        image.Texture = id
        table.insert(images, image)
    end
    ContentProvider:PreloadAsync(images)
end)

local function hourDistance(a, b)
    local d = math.abs(a - b) % 24
    return math.min(d, 24 - d)
end

local function nearestPhase(hour)
    local best, bestDistance = phases[1], math.huge
    for _, phase in ipairs(phases) do
        local distance = hourDistance(hour, phase.hour)
        if distance < bestDistance then
            best, bestDistance = phase, distance
        end
    end
    return best
end

local function blendLighting(hour)
    local count = #lightingKeys
    local step = 24 / count
    local position = (hour % 24) / step
    local index = math.floor(position)
    local t = position - index
    local a = lightingKeys[index % count + 1]
    local b = lightingKeys[(index + 1) % count + 1]
    if BLEND_LIGHTING then
        Lighting.Brightness = a.Brightness + (b.Brightness - a.Brightness) * t
        Lighting.Ambient = a.Ambient:Lerp(b.Ambient, t)
        Lighting.OutdoorAmbient = a.OutdoorAmbient:Lerp(b.OutdoorAmbient, t)
        Lighting.ColorShift_Top = a.ColorShift_Top:Lerp(b.ColorShift_Top, t)
        Lighting.FogColor = a.FogColor:Lerp(b.FogColor, t)
    end
    if BLEND_ATMOSPHERE and atmosphere and a.AtmosphereColor then
        atmosphere.Color = a.AtmosphereColor:Lerp(b.AtmosphereColor, t)
        atmosphere.Decay = a.AtmosphereDecay:Lerp(b.AtmosphereDecay, t)
    end
end

-- Same sun model Aether used to render the sky, which follows Roblox's own:
-- a circle around the east-west axis leaning south by LATITUDE - 23.5°.
local function expectedSunDirection(hour)
    local hourAngle = math.rad(hour * 15)
    local lean = math.rad(LATITUDE - 23.5)
    local rise = math.rad(SUNRISE_AZIMUTH)
    local east = Vector3.new(math.sin(rise), 0, -math.cos(rise))
    local south = Vector3.new(math.cos(rise), 0, math.sin(rise))
    return (east * (math.sin(hourAngle) * math.cos(lean)) - Vector3.yAxis * (math.cos(hourAngle) * math.cos(lean)) + south * math.sin(lean)).Unit
end

-- Warn once if Roblox's sun and the painted sky disagree by more than 15°.
local function checkSunAlignment()
    local expected = expectedSunDirection(Lighting.ClockTime)
    local actual = Lighting:GetSunDirection()
    local angle = math.deg(math.acos(math.clamp(expected:Dot(actual), -1, 1)))
    if angle > 15 then
        warn(string.format(
            "Aether: Roblox's sun is %.0f° from the sky's sun at %.2f h. Roblox sun %s, sky sun %s. Adjust Sunrise direction or Latitude in Aether and export again.",
            angle, Lighting.ClockTime, tostring(actual), tostring(expected)))
    end
end

local currentPhase, targetPhase, lastClock = nil, nil, nil
local driftStart, driftYaw = os.clock(), 0
local veil, fade = nil, nil

local function showPhase(phase)
    currentPhase = phase
    for property, id in pairs(phase.sky) do
        sky[property] = id
    end
end

local function beginSwitch(phase, now)
    if not currentPhase or SWITCH_MODE == "cut" then
        showPhase(phase)
    elseif SWITCH_MODE == "haze" and atmosphere then
        if veil and not veil.swapped then
            veil.phase = phase
        elseif not veil then
            veil = { phase = phase, from = now, swapped = false, haze = atmosphere.Haze, density = atmosphere.Density }
        end
    elseif SWITCH_MODE == "dome" and domeTemplate then
        if fade then fade.part:Destroy() end
        local part = domeTemplate:Clone()
        part.Anchored = true
        part.CanCollide = false
        part.CanQuery = false
        part.CanTouch = false
        part.CastShadow = false
        part.Size = Vector3.one * DOME_RADIUS * 2
        part.CFrame = CFrame.new(workspace.CurrentCamera.CFrame.Position) * CFrame.Angles(0, math.rad(driftYaw), 0)
        part.TextureID = currentPhase.dome
        part.Transparency = 0
        part.Parent = workspace.CurrentCamera
        fade = { part = part, from = now }
        showPhase(phase)
    else
        showPhase(phase)
    end
end

local function stepSwitch(now)
    if veil then
        local t = math.clamp((now - veil.from) / VEIL_SECONDS, 0, 1)
        local amount = math.sin(math.pi * t)
        atmosphere.Haze = veil.haze + VEIL_HAZE * amount
        atmosphere.Density = math.min(1, veil.density + VEIL_DENSITY * amount)
        if t >= 0.5 and not veil.swapped then
            veil.swapped = true
            showPhase(veil.phase)
        end
        if t >= 1 then
            atmosphere.Haze, atmosphere.Density = veil.haze, veil.density
            veil = nil
            if targetPhase ~= currentPhase then beginSwitch(targetPhase, now) end
        end
    end
    if fade then
        local t = (now - fade.from) / DOME_FADE_SECONDS
        if t >= 1 then
            fade.part:Destroy()
            fade = nil
        else
            fade.part.Transparency = t
            local camera = workspace.CurrentCamera
            fade.part.CFrame = CFrame.new(camera.CFrame.Position) * CFrame.Angles(0, math.rad(driftYaw), 0)
        end
    end
end

local function update()
    local now = os.clock()
    if DRIFT_SPEED ~= 0 then
        driftYaw = ((now - driftStart) * DRIFT_SPEED) % 360
        sky.SkyboxOrientation = Vector3.new(0, driftYaw, 0)
    end
    stepSwitch(now)
    local clock = Lighting.ClockTime
    if clock == lastClock then return end
    lastClock = clock
    local phase = nearestPhase(clock)
    if phase ~= targetPhase then
        targetPhase = phase
        beginSwitch(phase, now)
    end
    blendLighting(clock)
end

update()
checkSunAlignment()
RunService.RenderStepped:Connect(update)
`;
}
