/** Script templates used by "New from template" in the workspace and library. */

export interface ScriptTemplate {
  id: string
  name: string
  description: string
  category: 'Script' | 'LocalScript' | 'ModuleScript' | 'Pattern'
  suggestedTitle: string
  content: string
}

export const TEMPLATES: ScriptTemplate[] = [
  {
    id: 'module-skeleton',
    name: 'ModuleScript skeleton',
    description: 'Service-oriented module with a typed API table and private helpers.',
    category: 'ModuleScript',
    suggestedTitle: 'MyModule',
    content: `--!strict
-- MyModule
-- Summary: Reusable module. Require it from other scripts and call its public functions.

local MyModule = {}

export type Config = {
    maxItems: number,
    enabled: boolean,
}

local DEFAULT_CONFIG: Config = {
    maxItems = 10,
    enabled = true,
}

function MyModule.new(config: Config?): Config
    local resolved: Config = {
        maxItems = if config and config.maxItems then config.maxItems else DEFAULT_CONFIG.maxItems,
        enabled = if config and config.enabled ~= nil then config.enabled else DEFAULT_CONFIG.enabled,
    }
    return resolved
end

function MyModule.describe(config: Config): string
    return string.format("MyModule(enabled=%s, maxItems=%d)", tostring(config.enabled), config.maxItems)
end

return MyModule`
  },
  {
    id: 'server-script',
    name: 'Server script with player lifecycle',
    description: 'ServerScript that reacts to players joining and leaving, with a clean teardown.',
    category: 'Script',
    suggestedTitle: 'PlayerLifecycle',
    content: `--!strict
-- PlayerLifecycle (ServerScript — place in ServerScriptService)

local Players = game:GetService("Players")

local function onPlayerAdded(player: Player)
    print(string.format("[PlayerLifecycle] %s joined (UserId %d)", player.Name, player.UserId))

    player.CharacterAdded:Connect(function(character: Model)
        local humanoid = character:WaitForChild("Humanoid") :: Humanoid
        humanoid.Died:Connect(function()
            print(string.format("[PlayerLifecycle] %s died", player.Name))
        end)
    end)
end

local function onPlayerRemoving(player: Player)
    print(string.format("[PlayerLifecycle] %s left", player.Name))
end

Players.PlayerAdded:Connect(onPlayerAdded)
Players.PlayerRemoving:Connect(onPlayerRemoving)

for _, player in Players:GetPlayers() do
    onPlayerAdded(player)
end`
  },
  {
    id: 'local-ui',
    name: 'LocalScript UI button handler',
    description: 'Waits for UI, wires a button with a debounce, and prints feedback.',
    category: 'LocalScript',
    suggestedTitle: 'HudController',
    content: `--!strict
-- HudController (LocalScript — place in StarterPlayerScripts)

local Players = game:GetService("Players")
local player = Players.LocalPlayer

local screenGui = player:WaitForChild("PlayerGui"):WaitForChild("Hud") :: ScreenGui
local actionButton = screenGui:WaitForChild("ActionButton") :: TextButton
local statusLabel = screenGui:WaitForChild("StatusLabel") :: TextLabel

local busy = false

local function onActivated()
    if busy then
        return
    end

    busy = true
    statusLabel.Text = "Working..."
    task.wait(0.35)
    statusLabel.Text = "Done"
    busy = false
end

actionButton.Activated:Connect(onActivated)`
  },
  {
    id: 'remote-handler',
    name: 'RemoteEvent handler (server)',
    description: 'Server-side RemoteEvent listener with argument validation and rate limiting.',
    category: 'Script',
    suggestedTitle: 'RemoteHandler',
    content: `--!strict
-- RemoteHandler (ServerScript — place next to the RemoteEvent, e.g. ReplicatedStorage)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local remote = ReplicatedStorage:WaitForChild("RequestAction") :: RemoteEvent
local COOLDOWN_SECONDS = 0.25
local lastUsed: { [number]: number } = {}

remote.OnServerEvent:Connect(function(player: Player, action: unknown)
    -- Never trust the client: validate type and value range before doing anything.
    if type(action) ~= "string" then
        warn(string.format("[RemoteHandler] %s sent a non-string action", player.Name))
        return
    end

    local now = os.clock()
    local previous = lastUsed[player.UserId] or 0
    if now - previous < COOLDOWN_SECONDS then
        return
    end
    lastUsed[player.UserId] = now

    if action == "ping" then
        remote:FireClient(player, "pong", now)
    else
        warn(string.format("[RemoteHandler] unknown action from %s: %s", player.Name, action))
    end
end)

Players.PlayerRemoving:Connect(function(player: Player)
    lastUsed[player.UserId] = nil
end)`
  },
  {
    id: 'remote-client',
    name: 'RemoteEvent bridge (client)',
    description: 'LocalScript that fires a request and listens for the server reply.',
    category: 'LocalScript',
    suggestedTitle: 'RemoteClient',
    content: `--!strict
-- RemoteClient (LocalScript — place in StarterPlayerScripts)

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local remote = ReplicatedStorage:WaitForChild("RequestAction") :: RemoteEvent

local pendingId = 0

local function request(action: string)
    pendingId += 1
    remote:FireServer(action)
    print(string.format("[RemoteClient] sent %s (#%d)", action, pendingId))
end

remote.OnClientEvent:Connect(function(reply: string, sentAt: number)
    print(string.format("[RemoteClient] server replied %s after %.1f ms", reply, (os.clock() - sentAt) * 1000))
end)

request("ping")`
  },
  {
    id: 'datastore-service',
    name: 'DataStore with retries',
    description: 'Profile-style save/load helpers around DataStoreService with bounded retries.',
    category: 'ModuleScript',
    suggestedTitle: 'PlayerDataStore',
    content: `--!strict
-- PlayerDataStore (ModuleScript — place in ServerStorage)

local DataStoreService = game:GetService("DataStoreService")
local store = DataStoreService:GetDataStore("PlayerData_v1")

local PlayerDataStore = {}

local function withRetries<T>(label: string, fn: () -> T): (boolean, T?)
    local attempts = 0
    while attempts < 3 do
        attempts += 1
        local ok, result = pcall(fn)
        if ok then
            return true, result
        end
        warn(string.format("[PlayerDataStore] %s failed (attempt %d): %s", label, attempts, tostring(result)))
        task.wait(attempts * 0.5)
    end
    return false, nil
end

function PlayerDataStore.load(userId: number): { [string]: any }
    local ok, data = withRetries("load", function()
        return store:GetAsync(tostring(userId))
    end)
    if ok and type(data) == "table" then
        return data :: { [string]: any }
    end
    return { coins = 0, level = 1 }
end

function PlayerDataStore.save(userId: number, data: { [string]: any }): boolean
    local ok = withRetries("save", function()
        store:SetAsync(tostring(userId), data)
        return true
    end)
    return ok
end

return PlayerDataStore`
  },
  {
    id: 'heartbeat-loop',
    name: 'RunService loop',
    description: 'Frame-independent update loop using delta time with a safe bind/unbind pattern.',
    category: 'Pattern',
    suggestedTitle: 'FrameLoop',
    content: `--!nonstrict
-- FrameLoop (ModuleScript)
-- Runs a callback every frame with the frame delta, with a safe start/stop pair.

local RunService = game:GetService("RunService")

local FrameLoop = {}
FrameLoop.__index = FrameLoop

function FrameLoop.new(callback)
    return setmetatable({
        callback = callback,
        connection = nil,
        elapsed = 0,
    }, FrameLoop)
end

function FrameLoop:start()
    if self.connection then
        return
    end

    self.connection = RunService.Heartbeat:Connect(function(dt)
        self.elapsed += dt
        self.callback(dt)
    end)
end

function FrameLoop:stop()
    if self.connection then
        self.connection:Disconnect()
        self.connection = nil
    end
end

return FrameLoop`
  },
  {
    id: 'tween-helper',
    name: 'TweenService helper',
    description: 'Reusable tween function returning the tween so callers can listen to Completed.',
    category: 'ModuleScript',
    suggestedTitle: 'TweenHelper',
    content: `--!strict
-- TweenHelper (ModuleScript)

local TweenService = game:GetService("TweenService")

local TweenHelper = {}

function TweenHelper.to(
    instance: Instance,
    duration: number,
    goals: { [string]: any },
    style: Enum.EasingStyle?,
    direction: Enum.EasingDirection?
): Tween
    local info = TweenInfo.new(duration, style or Enum.EasingStyle.Quad, direction or Enum.EasingDirection.Out)
    local tween = TweenService:Create(instance, info, goals)
    tween:Play()
    return tween
end

return TweenHelper`
  }
]

export const TEMPLATE_CATEGORIES = ['Script', 'LocalScript', 'ModuleScript', 'Pattern'] as const
