/**
 * Offline quick-reference for the Roblox engine API. Each entry links to the official
 * documentation on create.roblox.com — the app never fetches docs at runtime.
 */

export type DocKind = 'class' | 'datatype' | 'guide' | 'library'

export interface DocMember {
  name: string
  signature: string
  summary: string
}

export interface ApiDocEntry {
  id: string
  name: string
  kind: DocKind
  category: string
  summary: string
  url: string
  members?: DocMember[]
  example?: string
}

const DOCS_BASE = 'https://create.roblox.com/docs/reference/engine'

export const API_DOCS: ApiDocEntry[] = [
  {
    id: 'game',
    name: 'game',
    kind: 'datatype',
    category: 'Core',
    summary: 'The root of the instance tree; the entry point for services on both server and client.',
    url: `${DOCS_BASE}/datatypes/DataModel`,
    members: [
      { name: 'GetService', signature: 'game:GetService(className: string): Instance', summary: 'Returns the service singleton for the given class name.' },
      { name: 'FindService', signature: 'game:FindService(className: string): Instance?', summary: 'Like GetService but returns nil when the service is unavailable.' },
      { name: 'Players', signature: 'game:GetService("Players")', summary: 'Player container service.' }
    ],
    example: `local Players = game:GetService("Players")\nlocal Workspace = game:GetService("Workspace")`
  },
  {
    id: 'workspace',
    name: 'workspace',
    kind: 'class',
    category: 'Core',
    summary: 'The 3D world: a container for BaseParts, Models and terrain. Shared between server and client.',
    url: `${DOCS_BASE}/classes/Workspace`,
    members: [
      { name: 'Raycast', signature: 'workspace:Raycast(origin, direction, params?)', summary: 'Casts a ray through the world and returns a RaycastResult.' },
      { name: 'GetPartsInPart', signature: 'workspace:GetPartsInPart(part, overlapParams?)', summary: 'Returns every BasePart overlapping the given part.' },
      { name: 'Gravity', signature: 'workspace.Gravity: number', summary: 'Global gravity in studs per second squared (default 196.2).' },
      { name: 'CurrentCamera', signature: 'workspace.CurrentCamera: Camera', summary: 'The camera currently rendering the client view.' }
    ]
  },
  {
    id: 'players',
    name: 'Players',
    kind: 'class',
    category: 'Services',
    summary: 'Manages connected Player objects. Server and client both see it, with different contents.',
    url: `${DOCS_BASE}/classes/Players`,
    members: [
      { name: 'PlayerAdded', signature: 'Players.PlayerAdded:Connect(function(player: Player))', summary: 'Fires when a player joins the experience.' },
      { name: 'PlayerRemoving', signature: 'Players.PlayerRemoving:Connect(function(player: Player))', summary: 'Fires just before a player leaves.' },
      { name: 'LocalPlayer', signature: 'Players.LocalPlayer: Player', summary: 'Client-only reference to the local player.' },
      { name: 'GetPlayers', signature: 'Players:GetPlayers(): { Player }', summary: 'Snapshot of all current players.' },
      { name: 'GetPlayerFromCharacter', signature: 'Players:GetPlayerFromCharacter(character: Model): Player?', summary: 'Resolves the Player that owns a character model.' }
    ]
  },
  {
    id: 'player',
    name: 'Player',
    kind: 'class',
    category: 'Objects',
    summary: 'A connected user. Owns a Character model, Backpack and PlayerGui while in the experience.',
    url: `${DOCS_BASE}/classes/Player`,
    members: [
      { name: 'CharacterAdded', signature: 'player.CharacterAdded:Connect(function(character: Model))', summary: 'Fires whenever the player spawns or respawns.' },
      { name: 'UserId', signature: 'player.UserId: number', summary: 'Unique, stable account identifier.' },
      { name: 'DisplayName', signature: 'player.DisplayName: string', summary: 'Display name chosen by the player.' },
      { name: 'Kick', signature: 'player:Kick(message?: string)', summary: 'Disconnects the player with an optional message.' }
    ]
  },
  {
    id: 'remote-event',
    name: 'RemoteEvent',
    kind: 'class',
    category: 'Networking',
    summary: 'One-way cross-boundary event: FireServer from a client, FireClient/FireAllClients from the server. Arguments are serialised by value; always validate on the server.',
    url: `${DOCS_BASE}/classes/RemoteEvent`,
    members: [
      { name: 'FireServer', signature: 'remote:FireServer(...args)', summary: 'Client → server invocation.' },
      { name: 'FireClient', signature: 'remote:FireClient(player, ...args)', summary: 'Server → one client.' },
      { name: 'FireAllClients', signature: 'remote:FireAllClients(...args)', summary: 'Server → every client.' },
      { name: 'OnServerEvent', signature: 'remote.OnServerEvent:Connect(function(player, ...args))', summary: 'Server-side listener; first argument is always the sender.' },
      { name: 'OnClientEvent', signature: 'remote.OnClientEvent:Connect(function(...args))', summary: 'Client-side listener.' }
    ],
    example: `-- Server\nremote.OnServerEvent:Connect(function(player, amount)\n\tif type(amount) ~= "number" then return end\n\tprint(player.Name, amount)\nend)`
  },
  {
    id: 'remote-function',
    name: 'RemoteFunction',
    kind: 'class',
    category: 'Networking',
    summary: 'Blocking request/response across the client-server boundary. Prefer RemoteEvents for high-frequency traffic; InvokeServer yields the calling thread.',
    url: `${DOCS_BASE}/classes/RemoteFunction`,
    members: [
      { name: 'InvokeServer', signature: 'remoteFunction:InvokeServer(...args)', summary: 'Client calls the server and yields for the return value.' },
      { name: 'OnServerInvoke', signature: 'remoteFunction.OnServerInvoke = function(player, ...args)', summary: 'Server handler; must return a value.' }
    ]
  },
  {
    id: 'datastore-service',
    name: 'DataStoreService',
    kind: 'class',
    category: 'Services',
    summary: 'Persistent key-value storage per experience, accessed from server scripts only. All calls can throw, so wrap them in pcall.',
    url: `${DOCS_BASE}/classes/DataStoreService`,
    members: [
      { name: 'GetDataStore', signature: 'DataStoreService:GetDataStore(name, scope?)', summary: 'Returns a named DataStore.' },
      { name: 'GetAsync', signature: 'store:GetAsync(key): any', summary: 'Reads a value; yields and can error.' },
      { name: 'SetAsync', signature: 'store:SetAsync(key, value)', summary: 'Overwrites a value.' },
      { name: 'UpdateAsync', signature: 'store:UpdateAsync(key, transform)', summary: 'Atomic read-modify-write using a transform callback.' }
    ]
  },
  {
    id: 'insert-service',
    name: 'InsertService',
    kind: 'class',
    category: 'Services',
    summary: 'Loads assets and models by id. Server-only and restricted to assets owned by the experience creator (or free models).',
    url: `${DOCS_BASE}/classes/InsertService`,
    members: [
      { name: 'LoadAsset', signature: 'InsertService:LoadAsset(assetId: number): Model', summary: 'Returns a model container with the asset.' }
    ]
  },
  {
    id: 'run-service',
    name: 'RunService',
    kind: 'class',
    category: 'Services',
    summary: 'Frame lifecycle events for client and server: Heartbeat, RenderStepped, Stepped, BindToRenderStep.',
    url: `${DOCS_BASE}/classes/RunService`,
    members: [
      { name: 'Heartbeat', signature: 'RunService.Heartbeat:Connect(function(dt: number))', summary: 'Fires every frame after physics on the server and client.' },
      { name: 'RenderStepped', signature: 'RunService.RenderStepped:Connect(function(dt: number))', summary: 'Client-only, fires before rendering.' },
      { name: 'IsServer', signature: 'RunService:IsServer(): boolean', summary: 'True in a server context.' },
      { name: 'IsClient', signature: 'RunService:IsClient(): boolean', summary: 'True in a client context.' }
    ]
  },
  {
    id: 'tween-service',
    name: 'TweenService',
    kind: 'class',
    category: 'Services',
    summary: 'Interpolates instance properties over time with easing.',
    url: `${DOCS_BASE}/classes/TweenService`,
    members: [
      { name: 'Create', signature: 'TweenService:Create(instance, tweenInfo, goals): Tween', summary: 'Builds a tween for the given properties.' },
      { name: 'Tween:Play', signature: 'tween:Play()', summary: 'Starts playback.' },
      { name: 'Tween.Completed', signature: 'tween.Completed:Connect(function(state))', summary: 'Fires when playback finishes or is cancelled.' }
    ]
  },
  {
    id: 'user-input-service',
    name: 'UserInputService',
    kind: 'class',
    category: 'Services',
    summary: 'Keyboard, mouse, touch and gamepad input on the client.',
    url: `${DOCS_BASE}/classes/UserInputService`,
    members: [
      { name: 'InputBegan', signature: 'UserInputService.InputBegan:Connect(function(input, gameProcessed))', summary: 'Raw input press; check gameProcessed to skip UI clicks.' },
      { name: 'IsKeyDown', signature: 'UserInputService:IsKeyDown(keyCode)', summary: 'True while a key is held.' }
    ]
  },
  {
    id: 'context-action-service',
    name: 'ContextActionService',
    kind: 'class',
    category: 'Services',
    summary: 'Binds actions to keys, buttons and touch controls with priorities — preferred over raw key checks for player controls.',
    url: `${DOCS_BASE}/classes/ContextActionService`,
    members: [
      { name: 'BindAction', signature: 'ContextActionService:BindAction(name, handler, createTouchButton, ...inputs)', summary: 'Binds an action handler.' },
      { name: 'UnbindAction', signature: 'ContextActionService:UnbindAction(name)', summary: 'Removes a binding.' }
    ]
  },
  {
    id: 'collection-service',
    name: 'CollectionService',
    kind: 'class',
    category: 'Services',
    summary: 'Tag-based instance management. Tags are a robust way to mark objects without relying on names.',
    url: `${DOCS_BASE}/classes/CollectionService`,
    members: [
      { name: 'GetTagged', signature: 'CollectionService:GetTagged(tag: string): { Instance }', summary: 'All instances carrying the tag.' },
      { name: 'AddTag', signature: 'CollectionService:AddTag(instance, tag)', summary: 'Adds a tag at runtime.' },
      { name: 'GetInstanceAddedSignal', signature: 'CollectionService:GetInstanceAddedSignal(tag)', summary: 'Fires when an instance gains the tag.' }
    ]
  },
  {
    id: 'http-service',
    name: 'HttpService',
    kind: 'class',
    category: 'Services',
    summary: 'JSON helpers on all contexts; HTTP requests only from server scripts with Allow HTTP Requests enabled in Game Settings.',
    url: `${DOCS_BASE}/classes/HttpService`,
    members: [
      { name: 'JSONEncode', signature: 'HttpService:JSONEncode(value): string', summary: 'Serialises a Luau value to JSON.' },
      { name: 'JSONDecode', signature: 'HttpService:JSONDecode(json: string): any', summary: 'Parses JSON into a Luau value.' },
      { name: 'RequestAsync', signature: 'HttpService:RequestAsync(options): Dictionary', summary: 'Server-only HTTP call (yields).' }
    ]
  },
  {
    id: 'teleport-service',
    name: 'TeleportService',
    kind: 'class',
    category: 'Services',
    summary: 'Moves players between places in the same experience.',
    url: `${DOCS_BASE}/classes/TeleportService`,
    members: [
      { name: 'TeleportAsync', signature: 'TeleportService:TeleportAsync(placeId, players, teleportOptions?)', summary: 'Server-side teleport with optional data.' }
    ]
  },
  {
    id: 'marketplace-service',
    name: 'MarketplaceService',
    kind: 'class',
    category: 'Services',
    summary: 'Monetisation: game passes, developer products and asset ownership checks.',
    url: `${DOCS_BASE}/classes/MarketplaceService`,
    members: [
      { name: 'UserOwnsGamePassAsync', signature: 'MarketplaceService:UserOwnsGamePassAsync(userId, gamePassId)', summary: 'Checks game pass ownership (server).' },
      { name: 'PromptGamePassPurchase', signature: 'MarketplaceService:PromptGamePassPurchase(player, gamePassId)', summary: 'Opens the purchase prompt for a player.' }
    ]
  },
  {
    id: 'instance',
    name: 'Instance',
    kind: 'class',
    category: 'Core',
    summary: 'Base class of every object in the Roblox object model.',
    url: `${DOCS_BASE}/classes/Instance`,
    members: [
      { name: 'new', signature: 'Instance.new(className: string, parent?)', summary: 'Creates an instance; pass parent last for performance.' },
      { name: 'FindFirstChild', signature: 'instance:FindFirstChild(name, recursive?)', summary: 'Returns the first matching child or nil.' },
      { name: 'WaitForChild', signature: 'instance:WaitForChild(name, timeout?)', summary: 'Yields until the child exists.' },
      { name: 'GetDescendants', signature: 'instance:GetDescendants(): { Instance }', summary: 'Every descendant, depth-first.' },
      { name: 'IsA', signature: 'instance:IsA(className: string): boolean', summary: 'Class inheritance check.' },
      { name: 'Destroy', signature: 'instance:Destroy()', summary: 'Disconnects events and removes the instance.' }
    ]
  },
  {
    id: 'base-part',
    name: 'BasePart',
    kind: 'class',
    category: '3D',
    summary: 'Shared base for Part, MeshPart, WedgePart, etc. Carries position, size, physics and appearance.',
    url: `${DOCS_BASE}/classes/BasePart`,
    members: [
      { name: 'CFrame', signature: 'part.CFrame: CFrame', summary: 'Position and rotation; assign to teleport.' },
      { name: 'Position', signature: 'part.Position: Vector3', summary: 'World position.' },
      { name: 'Anchored', signature: 'part.Anchored: boolean', summary: 'Prevents physics simulation.' },
      { name: 'Touched', signature: 'part.Touched:Connect(function(hit: BasePart))', summary: 'Fires when something touches the part; requires CanTouch.' }
    ]
  },
  {
    id: 'humanoid',
    name: 'Humanoid',
    kind: 'class',
    category: 'Characters',
    summary: 'Character health, movement and state controller.',
    url: `${DOCS_BASE}/classes/Humanoid`,
    members: [
      { name: 'Health', signature: 'humanoid.Health: number', summary: 'Current health (0 triggers Died).' },
      { name: 'WalkSpeed', signature: 'humanoid.WalkSpeed: number', summary: 'Default 16.' },
      { name: 'Died', signature: 'humanoid.Died:Connect(function())', summary: 'Fires when health reaches zero.' },
      { name: 'MoveDirection', signature: 'humanoid.MoveDirection: Vector3', summary: 'Direction the humanoid is walking.' }
    ]
  },
  {
    id: 'character',
    name: 'Model (Character)',
    kind: 'class',
    category: 'Characters',
    summary: 'A player or NPC character rig: Humanoid plus body parts.',
    url: `${DOCS_BASE}/classes/Model`,
    members: [
      { name: 'PrimaryPart', signature: 'model.PrimaryPart: BasePart?', summary: 'Reference part for PivotTo and MoveTo.' },
      { name: 'PivotTo', signature: 'model:PivotTo(cframe: CFrame)', summary: 'Moves the whole model by its pivot.' },
      { name: 'GetPivot', signature: 'model:GetPivot(): CFrame', summary: 'Current pivot CFrame.' }
    ]
  },
  {
    id: 'cframe',
    name: 'CFrame',
    kind: 'datatype',
    category: 'Math',
    summary: 'Coordinate frame: position plus 3x3 rotation. The core type for positioning parts and cameras.',
    url: `${DOCS_BASE}/datatypes/CFrame`,
    members: [
      { name: 'new', signature: 'CFrame.new(x, y, z)', summary: 'Translation-only CFrame.' },
      { name: 'Angles', signature: 'CFrame.Angles(rx, ry, rz)', summary: 'Rotation-only CFrame from radians.' },
      { name: 'LookAt', signature: 'CFrame.lookAt(at, target)', summary: 'CFrame positioned at `at` facing `target`.' },
      { name: 'Lerp', signature: 'cf:lerp(goal, alpha)', summary: 'Interpolates toward another CFrame.' }
    ]
  },
  {
    id: 'vector3',
    name: 'Vector3',
    kind: 'datatype',
    category: 'Math',
    summary: 'Three-component vector used for positions, directions, forces and sizes.',
    url: `${DOCS_BASE}/datatypes/Vector3`,
    members: [
      { name: 'new', signature: 'Vector3.new(x, y, z)', summary: 'Construct a vector.' },
      { name: 'Magnitude', signature: 'vector.Magnitude: number', summary: 'Length of the vector.' },
      { name: 'Unit', signature: 'vector.Unit: Vector3', summary: 'Normalised direction.' },
      { name: 'Dot', signature: 'a:Dot(b): number', summary: 'Dot product.' },
      { name: 'Cross', signature: 'a:Cross(b): Vector3', summary: 'Cross product.' }
    ]
  },
  {
    id: 'color3',
    name: 'Color3',
    kind: 'datatype',
    category: 'Math',
    summary: 'RGB colour with components in 0..1.',
    url: `${DOCS_BASE}/datatypes/Color3`,
    members: [
      { name: 'fromRGB', signature: 'Color3.fromRGB(r, g, b)', summary: 'Build from 0..255 integers.' },
      { name: 'fromHSV', signature: 'Color3.fromHSV(h, s, v)', summary: 'Build from hue/saturation/value (0..1).' },
      { name: 'Lerp', signature: 'a:lerp(b, alpha)', summary: 'Blend two colours.' }
    ]
  },
  {
    id: 'tween-info',
    name: 'TweenInfo',
    kind: 'datatype',
    category: 'Math',
    summary: 'Playback description for TweenService: duration, easing style/direction, repeat count, reverses and delay.',
    url: `${DOCS_BASE}/datatypes/TweenInfo`,
    members: [
      { name: 'new', signature: 'TweenInfo.new(time, easingStyle?, easingDirection?, repeatCount?, reverses?, delayTime?)', summary: 'All fields optional except time.' }
    ]
  },
  {
    id: 'enum',
    name: 'Enum',
    kind: 'datatype',
    category: 'Core',
    summary: 'Global access point to all enumerations (Enum.Material.Plastic, Enum.KeyCode.E, ...). Use EnumItem.Value for integers.',
    url: `${DOCS_BASE}/datatypes/Enum`,
    members: [
      { name: 'KeyCode', signature: 'Enum.KeyCode.E', summary: 'Keyboard and mouse button codes.' },
      { name: 'EasingStyle', signature: 'Enum.EasingStyle.Quad', summary: 'Tween easing curves.' },
      { name: 'Material', signature: 'Enum.Material.SmoothPlastic', summary: 'Part materials.' }
    ]
  },
  {
    id: 'color3ui',
    name: 'UDim2 / UDim',
    kind: 'datatype',
    category: 'UI',
    summary: 'UI positioning and sizing: combine relative scale with pixel offset.',
    url: `${DOCS_BASE}/datatypes/UDim2`,
    members: [
      { name: 'fromScale', signature: 'UDim2.fromScale(x, y)', summary: 'Purely relative size/position.' },
      { name: 'fromOffset', signature: 'UDim2.fromOffset(x, y)', summary: 'Purely pixel size/position.' },
      { name: 'new', signature: 'UDim2.new(xScale, xOffset, yScale, yOffset)', summary: 'Mix scale and offset.' }
    ]
  },
  {
    id: 'signal-behavior',
    name: 'RBXScriptSignal',
    kind: 'datatype',
    category: 'Core',
    summary: 'Event object returned by events such as Touched or PlayerAdded. Connect returns an RBXScriptConnection that you should disconnect when no longer needed.',
    url: `${DOCS_BASE}/datatypes/RBXScriptSignal`,
    members: [
      { name: 'Connect', signature: 'signal:Connect(callback): RBXScriptConnection', summary: 'Registers a listener.' },
      { name: 'Once', signature: 'signal:Once(callback)', summary: 'Fires the callback once, then disconnects.' },
      { name: 'Wait', signature: 'signal:Wait()', summary: 'Yields the calling thread until the next fire.' }
    ]
  },
  {
    id: 'luau-language',
    name: 'Luau syntax',
    kind: 'guide',
    category: 'Luau',
    summary: 'Luau is Roblox\'s gradually typed Lua 5.1 derivative: adds type annotations, `+=`, `if-then-else` expressions, generalized iteration, string interpolation and more.',
    url: 'https://create.roblox.com/docs/luau'
  },
  {
    id: 'luau-type-checking',
    name: 'Type checking',
    kind: 'guide',
    category: 'Luau',
    summary: 'Enable strict mode with `--!strict`, annotate values with `: Type`, and describe shapes with `type` / `export type`. Run luau-analyze (bundled with Lucid Studio) to catch errors before Studio.',
    url: 'https://create.roblox.com/docs/luau/type-checking'
  },
  {
    id: 'client-server',
    name: 'Client-server boundaries',
    kind: 'guide',
    category: 'Architecture',
    summary: 'The server is authoritative; clients only render and send requests. Never trust client data: validate types, ranges and permissions in every RemoteEvent handler.',
    url: 'https://create.roblox.com/docs/projects/client-server'
  },
  {
    id: 'remote-events-guide',
    name: 'Remote events and callbacks',
    kind: 'guide',
    category: 'Networking',
    summary: 'How RemoteEvents and RemoteFunctions cross the boundary, which containers they belong in (ReplicatedStorage) and how to secure them.',
    url: 'https://create.roblox.com/docs/scripting/events/remote'
  },
  {
    id: 'datastores-guide',
    name: 'Data stores',
    kind: 'guide',
    category: 'Data',
    summary: 'Saving player data, request budgets and limits, error handling and session locking patterns.',
    url: 'https://create.roblox.com/docs/cloud-services/data-stores'
  },
  {
    id: 'studio-shortcuts-guide',
    name: 'Studio shortcuts',
    kind: 'guide',
    category: 'Studio',
    summary: 'Official Roblox Studio keyboard shortcut reference; every binding can be changed in File → Advanced → Customize Shortcuts.',
    url: 'https://create.roblox.com/docs/studio/setting-up-roblox-studio'
  }
]

export const DOC_CATEGORIES = ['Core', 'Services', 'Objects', 'Networking', '3D', 'Characters', 'Data', 'Math', 'UI', 'Luau', 'Architecture', 'Studio'] as const
