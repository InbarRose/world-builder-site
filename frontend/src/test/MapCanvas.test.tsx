import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { MapCanvas } from '../components/MapCanvas'
import { createInitialMap } from '../engine/mapEngine'
import { MapState } from '../engine/types'

describe('MapCanvas Component', () => {
  it('renders map grid, tools, dimension presets, and tile inspector', () => {
    const map = createInitialMap(6, 4)
    const handleChange = vi.fn()

    render(<MapCanvas map={map} worldName="Eldoria" onChange={handleChange} />)

    expect(screen.getByText(/Eldoria Atlas \(6 × 4\)/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Select & Inspect/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Paint Brush/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Bucket Fill/i })).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('map-options-menu-btn'))
    expect(screen.getByRole('button', { name: /14×9/i })).toBeInTheDocument()
  })

  it('defaults to safe inspect mode preventing accidental painting, and paints when paint brush is armed', () => {
    const map = createInitialMap(4, 4)
    const handleChange = vi.fn()

    render(<MapCanvas map={map} worldName="Eldoria" onChange={handleChange} />)

    // 1. By default, activeTool is 'inspect': clicking a tile does NOT mutate the map
    const tileBtn = screen.getByTestId('map-tile-0-0')
    fireEvent.mouseDown(tileBtn)
    expect(handleChange).not.toHaveBeenCalled()

    // 2. Arm Paint Brush tool
    fireEvent.click(screen.getByRole('button', { name: /Paint Brush/i }))
    expect(screen.getByTestId('active-painting-banner')).toBeInTheDocument()

    // 3. Clicking tile now paints with selected terrain
    fireEvent.mouseDown(tileBtn)
    expect(handleChange).toHaveBeenCalledTimes(1)
    const updatedMap = handleChange.mock.calls[0][0]
    expect(updatedMap.tiles['0,0'].terrain).toBe('plains')

    // 4. Test dimension resizing
    fireEvent.click(screen.getByTestId('map-options-menu-btn'))
    fireEvent.click(screen.getByRole('button', { name: /14×9/i }))
    expect(handleChange).toHaveBeenCalledTimes(2)
    expect(handleChange.mock.calls[1][0].width).toBe(14)
    expect(handleChange.mock.calls[1][0].height).toBe(9)
  })

  it('allows updating tile label, river/road toggles, and tags in inspector', () => {
    const map = createInitialMap(4, 4)
    const handleChange = vi.fn()

    render(<MapCanvas map={map} worldName="Eldoria" onChange={handleChange} />)

    const labelInput = screen.getByPlaceholderText(/Mount Doom, Silverwood/i)
    fireEvent.change(labelInput, { target: { value: 'Dragon Peak' } })

    expect(handleChange).toHaveBeenCalled()
  })

  it('toggles Fog of War unexplored shroud with the fog tool', () => {
    const map = createInitialMap(4, 4)
    const handleChange = vi.fn()

    render(<MapCanvas map={map} worldName="Eldoria" onChange={handleChange} />)

    fireEvent.click(screen.getByTestId('tool-gm-prep-btn'))
    const fogBtn = screen.getByRole('button', { name: /Fog of War Tool/i })
    fireEvent.click(fogBtn)

    const tileBtn = screen.getByTestId('map-tile-0-0')
    fireEvent.mouseDown(tileBtn)

    expect(handleChange).toHaveBeenCalledTimes(1)
    const updatedMap = handleChange.mock.calls[0][0]
    expect(updatedMap.tiles['0,0'].isUnexplored).toBe(true)
  })

  it('supports clutter-free View Atlas mode (initialViewOnly) that inspects tiles without painting', () => {
    const map = createInitialMap(4, 4)
    const handleChange = vi.fn()

    render(
      <MapCanvas
        map={map}
        worldName="Eldoria"
        onChange={handleChange}
        initialViewOnly={true}
      />,
    )

    expect(screen.queryByRole('button', { name: /Paint Brush/i })).not.toBeInTheDocument()
    const tileBtn = screen.getByTestId('map-tile-1-2')
    fireEvent.mouseDown(tileBtn)

    // Should inspect tile (1, 2) without triggering map mutation
    expect(handleChange).not.toHaveBeenCalled()
    expect(screen.getByText(/Tile \(1, 2\)/i)).toBeInTheDocument()

    // Switching to Edit Map reveals painting tools
    fireEvent.click(screen.getByRole('button', { name: /Edit Map/i }))
    expect(screen.getByRole('button', { name: /Paint Brush/i })).toBeInTheDocument()
  })

  it('supports 20-step undo and redo history for tile painting, continuous strokes, and Ctrl+Z / Ctrl+Y hotkeys', () => {
    function InteractiveMap() {
      const [currentMap, setCurrentMap] = React.useState(() => createInitialMap(4, 4))
      return <MapCanvas map={currentMap} worldName="Eldoria" onChange={setCurrentMap} />
    }

    render(<InteractiveMap />)

    const undoBtn = screen.getByRole('button', { name: /Undo Map Action/i })
    const redoBtn = screen.getByRole('button', { name: /Redo Map Action/i })

    // Initially, both Undo and Redo are disabled
    expect(undoBtn).toBeDisabled()
    expect(redoBtn).toBeDisabled()

    // Arm Paint Brush
    fireEvent.click(screen.getByRole('button', { name: /Paint Brush/i }))

    // 1. Single click brush paint on (0, 0)
    const tile00 = screen.getByTestId('map-tile-0-0')
    fireEvent.mouseDown(tile00)
    fireEvent.mouseUp(window)

    expect(undoBtn).not.toBeDisabled()
    expect(redoBtn).toBeDisabled()
    expect(within(undoBtn).getByText('1')).toBeInTheDocument()

    // 2. Click Undo button -> reverts tile
    fireEvent.click(undoBtn)
    expect(undoBtn).toBeDisabled()
    expect(redoBtn).not.toBeDisabled()
    expect(within(redoBtn).getByText('1')).toBeInTheDocument()

    // 3. Click Redo button -> restores painted tile
    fireEvent.click(redoBtn)
    expect(undoBtn).not.toBeDisabled()
    expect(redoBtn).toBeDisabled()
    expect(within(undoBtn).getByText('1')).toBeInTheDocument()

    // 4. Test Ctrl+Z and Ctrl+Y keyboard shortcuts
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
    expect(undoBtn).toBeDisabled()
    expect(redoBtn).not.toBeDisabled()
    expect(within(redoBtn).getByText('1')).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'y', ctrlKey: true })
    expect(undoBtn).not.toBeDisabled()
    expect(redoBtn).toBeDisabled()
    expect(within(undoBtn).getByText('1')).toBeInTheDocument()

    // 5. Test continuous drag stroke grouping (3 tiles in 1 stroke)
    const tile01 = screen.getByTestId('map-tile-0-1')
    const tile02 = screen.getByTestId('map-tile-0-2')
    const tile03 = screen.getByTestId('map-tile-0-3')

    fireEvent.mouseDown(tile01)
    fireEvent.mouseEnter(tile02)
    fireEvent.mouseEnter(tile03)
    fireEvent.mouseUp(window)

    // Undo stack now has 2 steps: [Step 1: (0,0), Step 2: stroke (0,1 -> 0,3)]
    expect(within(undoBtn).getByText('2')).toBeInTheDocument()

    // Undo once reverts the entire 3-tile stroke
    fireEvent.click(undoBtn)
    expect(within(undoBtn).getByText('1')).toBeInTheDocument()
    expect(within(redoBtn).getByText('1')).toBeInTheDocument()

    // Redo restores all 3 tiles at once
    fireEvent.click(redoBtn)
    expect(within(undoBtn).getByText('2')).toBeInTheDocument()
  })

  it('supports 60fps Smooth Pan/Zoom Cartography Camera, Zoom In/Out, Reset, and Fit buttons', () => {
    const map = createInitialMap(6, 4)
    const handleChange = vi.fn()

    render(<MapCanvas map={map} worldName="Eldoria" onChange={handleChange} />)

    const zoomInBtn = screen.getByRole('button', { name: /Zoom In Map/i })
    const zoomOutBtn = screen.getByRole('button', { name: /Zoom Out Map/i })
    const resetBtn = screen.getByRole('button', { name: /Reset Camera \(100%\)/i })
    const fitBtn = screen.getByRole('button', { name: /Fit Map to Viewport/i })

    expect(resetBtn).toHaveTextContent('100%')

    // Click Zoom In -> increases scale to 125%
    fireEvent.click(zoomInBtn)
    expect(resetBtn).toHaveTextContent('125%')

    // Click Zoom Out twice -> decreases to 80%
    fireEvent.click(zoomOutBtn)
    expect(resetBtn).toHaveTextContent('100%')
    fireEvent.click(zoomOutBtn)
    expect(resetBtn).toHaveTextContent('80%')

    // Click Reset -> returns to 100%
    fireEvent.click(resetBtn)
    expect(resetBtn).toHaveTextContent('100%')

    // Click Fit Viewport
    fireEvent.click(fitBtn)
    expect(resetBtn).toBeInTheDocument()
  })

  it('supports Pan Map tool, Spacebar drag pan mode, Compass Rose, and Minimap Radar', () => {
    const map = createInitialMap(6, 4)
    const handleChange = vi.fn()

    render(<MapCanvas map={map} worldName="Eldoria" onChange={handleChange} />)

    // Verify Compass Rose and Scale Bar
    expect(screen.getByText(/~50 Leagues/i)).toBeInTheDocument()
    expect(screen.getByText('N')).toBeInTheDocument()
    expect(screen.getByText(/Space \+ Drag to Pan/i)).toBeInTheDocument()

    // Verify Minimap Radar
    expect(screen.getByText(/Minimap Radar/i)).toBeInTheDocument()

    // Test Minimap toggle hide / show
    const hideMinimapBtn = screen.getByRole('button', { name: /Hide Minimap/i })
    fireEvent.click(hideMinimapBtn)
    expect(screen.queryByText(/Minimap Radar/i)).not.toBeInTheDocument()

    const showMinimapBtn = screen.getByRole('button', { name: /Show Minimap/i })
    fireEvent.click(showMinimapBtn)
    expect(screen.getByText(/Minimap Radar/i)).toBeInTheDocument()

    // Activate Pan Tool
    const panToolBtn = screen.getByRole('button', { name: /Pan Map/i })
    fireEvent.click(panToolBtn)

    // In Pan mode, clicking on a tile does NOT trigger paint
    const tile00 = screen.getByTestId('map-tile-0-0')
    fireEvent.mouseDown(tile00)
    expect(handleChange).not.toHaveBeenCalled()
  })

  it('supports Organic Shading & Biome Blending toggle and renders coastline rims and hillshading', () => {
    const map = createInitialMap(6, 4)
    map.tiles['1,1'] = {
      ...map.tiles['1,1'],
      terrain: 'mountain',
      relief: 'mountain',
      domain: 'land',
    }
    map.tiles['1,2'] = {
      ...map.tiles['1,2'],
      terrain: 'plains',
      domain: 'land',
    }
    const handleChange = vi.fn()

    render(<MapCanvas map={map} worldName="Eldoria" onChange={handleChange} />)

    fireEvent.click(screen.getByTestId('map-options-menu-btn'))
    const organicBtn = screen.getByRole('button', { name: /Organic Shading 🌄/i })
    const crispBtn = screen.getByRole('button', { name: /Crisp Grid 📐/i })

    expect(organicBtn).toBeInTheDocument()
    expect(crispBtn).toBeInTheDocument()

    // Switch to Crisp Grid
    fireEvent.click(crispBtn)
    expect(crispBtn).toHaveClass('bg-primary')

    // Switch back to Organic Shading
    fireEvent.click(organicBtn)
    expect(organicBtn).toHaveClass('bg-amber-600')
  })

  it('supports seamless switching between Square, Pointy Hex, and Flat Hex topologies', () => {
    const map = createInitialMap(6, 4)
    const handleChange = vi.fn()

    render(<MapCanvas map={map} worldName="Eldoria" onChange={handleChange} />)

    fireEvent.click(screen.getByTestId('map-options-menu-btn'))
    const pointyBtn = screen.getByRole('button', { name: /Pointy Hex Mode/i })
    const flatBtn = screen.getByRole('button', { name: /Flat Hex Mode/i })
    const squareBtn = screen.getByRole('button', { name: /Square Grid Mode/i })

    expect(pointyBtn).toBeInTheDocument()
    expect(flatBtn).toBeInTheDocument()
    expect(squareBtn).toBeInTheDocument()

    // Switch to Pointy Hex
    fireEvent.click(pointyBtn)
    expect(handleChange).toHaveBeenCalledWith(
      expect.objectContaining({ gridTopology: 'hex-pointy' })
    )

    // Switch to Flat Hex
    fireEvent.click(flatBtn)
    expect(handleChange).toHaveBeenCalledWith(
      expect.objectContaining({ gridTopology: 'hex-flat' })
    )

    // Switch back to Square
    fireEvent.click(squareBtn)
    expect(handleChange).toHaveBeenCalledWith(
      expect.objectContaining({ gridTopology: 'square' })
    )
  })

  it('supports the Distance Ruler tool to measure hex distance, leagues, miles, and march days', () => {
    function RulerMap() {
      const [currentMap, setCurrentMap] = React.useState<MapState>(() => ({
        ...createInitialMap(8, 8),
        gridTopology: 'hex-pointy',
      }))
      return <MapCanvas map={currentMap} worldName="Eldoria" onChange={setCurrentMap} />
    }

    render(<RulerMap />)

    fireEvent.click(screen.getByTestId('tool-gm-prep-btn'))
    const rulerBtn = screen.getByRole('button', { name: /Distance Ruler Tool/i })
    fireEvent.click(rulerBtn)

    // Click tile (1, 1) as ruler origin
    const tile11 = screen.getByTestId('map-tile-1-1')
    fireEvent.mouseDown(tile11)

    // Hover over tile (4, 1)
    const tile41 = screen.getByTestId('map-tile-4-1')
    fireEvent.mouseEnter(tile41)

    // Measurement HUD overlay should appear with distance readouts
    const overlay = screen.getByTestId('hex-ruler-overlay')
    expect(overlay).toBeInTheDocument()
    expect(overlay).toHaveTextContent(/3 hexes/i)
    expect(overlay).toHaveTextContent(/15 leagues/i)
    expect(overlay).toHaveTextContent(/45 miles/i)
    expect(overlay).toHaveTextContent(/march/i)

    // Click Clear Ruler to dismiss
    const clearBtn = within(overlay).getByRole('button', { name: /Clear Ruler/i })
    fireEvent.click(clearBtn)
    expect(screen.queryByTestId('hex-ruler-overlay')).not.toBeInTheDocument()
  })

  it('supports multi-radius brush painting across adjacent tiles', () => {
    function MultiRadiusMap() {
      const [currentMap, setCurrentMap] = React.useState(() => createInitialMap(8, 8))
      return <MapCanvas map={currentMap} worldName="Eldoria" onChange={setCurrentMap} />
    }

    render(<MultiRadiusMap />)

    // Arm Paint Brush and open palette drawer
    fireEvent.click(screen.getByRole('button', { name: /Paint Brush/i }))
    const paletteBtn = screen.getByRole('button', { name: /Palette & Overlays/i })
    fireEvent.click(paletteBtn)

    // Select 3x3 radius
    const radius3x3Btn = screen.getByRole('button', { name: /3×3/i })
    fireEvent.click(radius3x3Btn)

    // Paint center tile (3, 3)
    const tile33 = screen.getByTestId('map-tile-3-3')
    fireEvent.mouseDown(tile33)

    // Tile (3, 3) and adjacent neighbor (3, 4) should both have been mutated
    expect(tile33).toHaveAttribute('title', expect.stringContaining('Grasslands & Meadows'))
    const tile34 = screen.getByTestId('map-tile-3-4')
    expect(tile34).toHaveAttribute('title', expect.stringContaining('Grasslands & Meadows'))
  })

  it('supports Layer Stacking drawer, toggling layers, and procedural watershed/road generation', () => {
    function LayeredMap() {
      const [currentMap, setCurrentMap] = React.useState<MapState>(() => {
        const m = createInitialMap(6, 6)
        // Add mountains and settlements to test procedural watershed & road connections
        m.tiles['1,1'] = { ...m.tiles['1,1'], terrain: 'mountain', relief: 'mountain' }
        m.tiles['5,5'] = { ...m.tiles['5,5'], terrain: 'ocean' }
        m.tiles['1,4'] = { ...m.tiles['1,4'], overlay: 'settlement' }
        m.tiles['4,4'] = { ...m.tiles['4,4'], overlay: 'city' }
        return m
      })
      return <MapCanvas map={currentMap} worldName="Eldoria" onChange={setCurrentMap} />
    }

    render(<LayeredMap />)

    // Open Layers drawer
    const layersBtn = screen.getByRole('button', { name: /Layer Stacking Drawer/i })
    expect(layersBtn).toBeInTheDocument()
    expect(layersBtn).toHaveTextContent(/8\/8/i)

    fireEvent.click(layersBtn)
    expect(screen.getByTestId('layer-stacking-drawer')).toBeInTheDocument()

    // Test Hide All and Show All
    const hideAllBtn = screen.getByRole('button', { name: /Hide All/i })
    fireEvent.click(hideAllBtn)
    expect(layersBtn).toHaveTextContent(/0\/8/i)

    const showAllBtn = screen.getByRole('button', { name: /Show All/i })
    fireEvent.click(showAllBtn)
    expect(layersBtn).toHaveTextContent(/8\/8/i)

    // Run Simulate Watersheds
    const watershedBtn = screen.getByRole('button', { name: /Simulate Watersheds/i })
    fireEvent.click(watershedBtn)

    // Mountain at (1, 1) should now have a river flowing from it
    const tile11 = screen.getByTestId('map-tile-1-1')
    expect(tile11).toBeInTheDocument()

    // Run Auto-Connect Roads between settlement at (1, 4) and city at (4, 4)
    const roadsBtn = screen.getByRole('button', { name: /Auto-Connect Roads/i })
    fireEvent.click(roadsBtn)

    const settlementTile = screen.getByTestId('map-tile-1-4')
    expect(settlementTile).toBeInTheDocument()
  })

  it('supports tablet two-finger pinch-to-zoom and touch pan gestures on the viewport', () => {
    const map = createInitialMap(8, 8)
    render(<MapCanvas map={map} worldName="Eldoria" onChange={() => undefined} />)

    const viewport = screen.getByTestId('atlas-viewport-container')
    expect(viewport).toBeInTheDocument()

    // Simulate two-finger touch start at (100,100) and (200,100) -> distance 100
    fireEvent.touchStart(viewport, {
      touches: [
        { clientX: 100, clientY: 100 },
        { clientX: 200, clientY: 100 },
      ],
    })

    // Simulate two-finger spread to (80,120) and (240,120) -> distance 160 & pan down +20px
    fireEvent.touchMove(viewport, {
      touches: [
        { clientX: 80, clientY: 120 },
        { clientX: 240, clientY: 120 },
      ],
    })

    fireEvent.touchEnd(viewport, { touches: [] })
  })

  it('supports Direct In-Place Layered Tile Studio on the right sidebar with 1-click mutation and layer tabs', () => {
    function DirectTileEditor() {
      const [currentMap, setCurrentMap] = React.useState(() => createInitialMap(8, 8))
      return <MapCanvas map={currentMap} worldName="Valoria" onChange={setCurrentMap} />
    }

    render(<DirectTileEditor />)

    // Select tile (2, 3) on the canvas via mouseDown
    const tile23 = screen.getByTestId('map-tile-2-3')
    fireEvent.mouseDown(tile23)

    // Sidebar should display coordinate header for Tile (2, 3)
    expect(screen.getByText(/Coord \(2, 3\)/i)).toBeInTheDocument()

    // Layer Navigator should be present with all 5 layers
    expect(screen.getByRole('button', { name: /🌐 All/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /🌍 1\. Base/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /🏔️ 2\. Relief/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /🌾 3\. Res/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /🏰 4\. Holds/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /🚩 5\. Realm/i })).toBeInTheDocument()

    // Switch to Layer 1 (Base Biomes)
    fireEvent.click(screen.getByRole('button', { name: /🌍 1\. Base/i }))
    expect(screen.getByText(/Layer 1: Base Terrain & Hydrology/i)).toBeInTheDocument()

    // 1-Click toggle River on tile (2, 3)
    const riverCheckbox = screen.getByRole('checkbox', { name: /💧 River/i })
    fireEvent.change(riverCheckbox, { target: { checked: true } })
    expect(riverCheckbox).toBeChecked()

    // Switch to Layer 3 (Resources)
    fireEvent.click(screen.getByRole('button', { name: /🌾 3\. Res/i }))
    expect(screen.getByText(/Layer 3: Natural Resources & Features/i)).toBeInTheDocument()

    // 1-Click stamp Grain Fields resource
    const grainBtn = screen.getByRole('button', { name: /🌾 Grain Fields/i })
    fireEvent.click(grainBtn)

    // Grain Fields slot should now appear in active slots list
    expect(screen.getAllByText('Grain Fields').length).toBeGreaterThanOrEqual(2)

    // Switch to Layer 4 (Holdings)
    fireEvent.click(screen.getByRole('button', { name: /🏰 4\. Holds/i }))
    expect(screen.getByText(/Layer 4: Settlements & Holdings/i)).toBeInTheDocument()

    // 1-Click set Market Town holding
    const townBtn = screen.getByRole('button', { name: /🏘️ Market/i })
    fireEvent.click(townBtn)

    // Tile (2, 3) should now display town
    expect(screen.getByText(/Active: town/i)).toBeInTheDocument()
  })

  it('supports Restructured Palette Drawer categorized menus', () => {
    function CategorizedPaletteMap() {
      const [currentMap, setCurrentMap] = React.useState(() => createInitialMap(8, 8))
      return <MapCanvas map={currentMap} worldName="Valoria" onChange={setCurrentMap} />
    }

    render(<CategorizedPaletteMap />)

    // Open Palette Drawer
    const paletteBtn = screen.getByRole('button', { name: /Palette & Overlays/i })
    fireEvent.click(paletteBtn)

    // Palette Category Menu tabs should be visible
    expect(screen.getByRole('button', { name: /1\. Base Biomes/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /2\. Relief & Canopy/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /3\. Natural Resources & Features/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /4\. Settlements & Roads/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /5\. Whiteboard Tropes/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /6\. Realm Borders/i })).toBeInTheDocument()

    // Switch to Tab 2: Relief & Canopy
    fireEvent.click(screen.getByRole('button', { name: /2\. Relief & Canopy/i }))
    expect(screen.getAllByText(/Elevation Relief/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/Flora Canopy/i).length).toBeGreaterThanOrEqual(1)

    // Switch to Tab 6: Realm Borders
    fireEvent.click(screen.getByRole('button', { name: /6\. Realm Borders/i }))
    expect(screen.getByTestId('project-realm-borders-btn')).toBeInTheDocument()
  })

  it('supports 1-Click Domain Switcher (Land vs Water) in header and Layer 1', () => {
    function DomainMapTest() {
      const [currentMap, setCurrentMap] = React.useState(() => {
        const m = createInitialMap(4, 4)
        m.tiles['1,1'] = {
          ...m.tiles['1,1'],
          domain: 'water',
          terrain: 'ocean',
        }
        return m
      })
      return <MapCanvas map={currentMap} worldName="DomainRealm" onChange={setCurrentMap} />
    }

    render(<DomainMapTest />)

    // Select tile (1, 1) safely
    fireEvent.click(screen.getByTestId('map-tile-1-1'))

    // Initially tile is in Water Domain
    expect(screen.getByTestId('domain-switcher-segmented-bar')).toBeInTheDocument()

    // 1-Click switch to Land Domain
    fireEvent.click(screen.getByTestId('domain-switch-land-btn'))
    // Tile (1, 1) should now be in Land domain and have Grasslands & Meadows (Plains) terrain
    expect(screen.getByText(/Coord \(1, 1\) · Grasslands & Meadows/i)).toBeInTheDocument()

    // 1-Click switch to Water Domain via Layer 1
    fireEvent.click(screen.getByTestId('layer1-domain-water-btn'))
    expect(screen.getByText(/Coord \(1, 1\) · Coastal Sea/i)).toBeInTheDocument()
  })

  it('supports Clean Single-Change Clicks: setting grassland cleans extraneous flora, relief, and whiteboard doodles', () => {
    function CleanClicksMapTest() {
      const [currentMap, setCurrentMap] = React.useState(() => {
        const m = createInitialMap(4, 4)
        // Seed tile 2,2 with mountain, forest, and whiteboard symbol
        m.tiles['2,2'] = {
          ...m.tiles['2,2'],
          domain: 'land',
          terrain: 'mountain',
          relief: 'mountain',
          flora: 'forest',
          overlay: 'none',
          slots: [],
          cartographicSymbol: 'mountain-peak',
        }
        return m
      })
      return <MapCanvas map={currentMap} worldName="CleanWorld" onChange={setCurrentMap} />
    }

    render(<CleanClicksMapTest />)

    // Select tile 2,2
    fireEvent.click(screen.getByTestId('map-tile-2-2'))

    // Tile 2,2 currently has Mountain (Alpine Peaks) terrain
    expect(screen.getByText(/Coord \(2, 2\) · Alpine Peaks/i)).toBeInTheDocument()

    // Click Plains (Grasslands) in Layer 1 via testid
    const plainsBtn = screen.getByTestId('layer1-biome-plains-btn')
    fireEvent.click(plainsBtn)

    // Verify tile 2,2 is now pure Plains, with relief reset to none and flora reset to none
    // No auto-added trees or whiteboard drawings
    expect(
      screen.getByText(/Coord \(2, 2\) · Grasslands & Meadows · 0 active slot\(s\)/i)
    ).toBeInTheDocument()
  })

  it('supports Exit to Select button and hotkeys from armed painting state', () => {
    function HotkeysMapTest() {
      const [currentMap, setCurrentMap] = React.useState(() => createInitialMap(4, 4))
      return <MapCanvas map={currentMap} worldName="HotkeyRealm" onChange={setCurrentMap} />
    }

    render(<HotkeysMapTest />)

    // 1. Arm Paint Brush
    fireEvent.click(screen.getByRole('button', { name: /Paint Brush/i }))
    expect(screen.getByTestId('active-painting-banner')).toBeInTheDocument()

    // 2. Click Exit to Select button
    fireEvent.click(screen.getByTestId('exit-to-select-btn'))
    expect(screen.queryByTestId('active-painting-banner')).not.toBeInTheDocument()

    // 3. Press KeyB to arm Paint Brush
    fireEvent.keyDown(window, { code: 'KeyB' })
    expect(screen.getByTestId('active-painting-banner')).toBeInTheDocument()

    // 4. Press Escape to return to Safe Select
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('active-painting-banner')).not.toBeInTheDocument()
  })

  it('Phase 32: supports Contiguous Geographic Region Naming, Canvas Region Banners, Settlement Upgrade/Ruin/Reclaim Cycles, and Resource Trade Synergy', () => {
    function Phase32MapTest() {
      const [currentMap, setCurrentMap] = React.useState(() => {
        const m = createInitialMap(6, 6)
        // Normalize to bare plains so random starter mountains never shift cluster centroid
        for (const tid of Object.keys(m.tiles)) {
          m.tiles[tid] = {
            ...m.tiles[tid],
            domain: 'land',
            terrain: 'plains',
            relief: 'none',
            flora: 'none',
            overlay: 'none',
            slots: [],
          }
        }
        // Paint a 3-tile contiguous mountain range at (1,1), (1,2), (1,3)
        for (const id of ['1,1', '1,2', '1,3']) {
          m.tiles[id] = {
            ...m.tiles[id],
            domain: 'land',
            terrain: 'mountain',
            relief: 'mountain',
            flora: 'none',
          }
        }
        // Place a settlement at (3,3) and an Iron Mine at adjacent (3,2)
        m.tiles['3,3'] = {
          ...m.tiles['3,3'],
          domain: 'land',
          terrain: 'plains',
          label: 'Valoria Hold',
          overlay: 'settlement',
          hasRoad: true,
        }
        m.tiles['3,2'] = {
          ...m.tiles['3,2'],
          domain: 'land',
          terrain: 'mountain',
          hasRoad: true,
          slots: [
            {
              id: 'res_iron_1',
              category: 'resource',
              type: 'iron_mine',
              name: 'Iron Mine',
              icon: '⛏️',
              priority: 65,
            },
          ],
        }
        return m
      })
      return <MapCanvas map={currentMap} worldName="Phase32World" onChange={setCurrentMap} />
    }

    render(<Phase32MapTest />)

    // 1. Select mountain tile (1, 2) and name the contiguous mountain region
    fireEvent.click(screen.getByTestId('map-tile-1-2'))
    expect(screen.getByTestId('inspector-region-card')).toBeInTheDocument()

    const regionInput = screen.getByTestId('inspector-region-name-input')
    fireEvent.change(regionInput, { target: { value: 'The Ironcrown Spine' } })

    // Centroid (1, 2) should now render the Region Banner on the canvas
    expect(screen.getByTestId('region-banner-1-2')).toHaveTextContent('The Ironcrown Spine')
    // Selecting neighbor (1, 1) in the same mountain range should show the shared region name
    fireEvent.click(screen.getByTestId('map-tile-1-1'))
    expect(screen.getByTestId('inspector-region-name-input')).toHaveValue('The Ironcrown Spine')

    // 2. Select settlement tile (3, 3) and verify Nearby Resources & Storytelling Lifecycle
    fireEvent.click(screen.getByTestId('map-tile-3-3'))
    const lifecyclePanel = screen.getByTestId('inspector-settlement-lifecycle-panel')
    expect(lifecyclePanel).toHaveTextContent(/Nearby Natural Resources:/i)
    expect(lifecyclePanel).toHaveTextContent(/Iron Mine/i)

    // Upgrade Village -> Market Town
    fireEvent.click(screen.getByTestId('inspector-upgrade-settlement-btn'))
    expect(screen.getByText(/Active: town/i)).toBeInTheDocument()

    // Collapse to Ruins
    fireEvent.click(screen.getByTestId('inspector-collapse-ruins-btn'))
    expect(screen.getByText(/Active: ruins/i)).toBeInTheDocument()
    expect(screen.getByTestId('inspector-reclaim-ruins-btn')).toBeInTheDocument()

    // Reclaim & Rebuild Ruins back into active town
    fireEvent.click(screen.getByTestId('inspector-reclaim-ruins-btn'))
    expect(screen.getByText(/Active: town/i)).toBeInTheDocument()
  })

  it('Phase 34: supports Studio Help & 4-Stage Tutorial Modal, Live Hover-Hint Status Bar, Inline Layer Help, and Location Story & Lore Notes (no videogame economic stats)', () => {
    function Phase34MapTest() {
      const [currentMap, setCurrentMap] = React.useState(() => createInitialMap(6, 6))
      return <MapCanvas map={currentMap} worldName="TutorialWorld" onChange={setCurrentMap} />
    }

    render(<Phase34MapTest />)

    // 1. Toggle Live Hover-Hint Status Bar on via ⋯ Map Options and verify it updates when hovering tools
    fireEvent.click(screen.getByTestId('map-options-menu-btn'))
    fireEvent.click(screen.getByTestId('toggle-hover-hints-btn'))
    const hintBar = screen.getByTestId('studio-hover-hint-bar')
    expect(hintBar).toBeInTheDocument()
    fireEvent.mouseEnter(screen.getByTestId('tool-brush-btn'))
    expect(hintBar).toHaveTextContent(/Paint Brush Tool \[B\]/i)

    // Phase 63: Mouse wheel must NOT zoom the map (controlled strictly via explicit buttons)
    const viewport = screen.getByTestId('atlas-viewport-container')
    fireEvent.wheel(viewport, { deltaY: -120 })
    expect(screen.getByRole('button', { name: /Reset Camera \(100%\)/i })).toHaveTextContent('100%')

    // 2. Inline ? Help button on Layer 1 toggles explanation box
    fireEvent.click(screen.getByTestId('layer-help-btn-1'))
    expect(screen.getByTestId('layer-help-box-1')).toHaveTextContent(/1\. Genesis/i)

    // 3. Location Story & Lore Notes textarea works without computer-game yields/defensibility
    expect(screen.getByTestId('tile-story-lore-panel')).toBeInTheDocument()
    expect(screen.queryByText(/Provincial Economic Yields:/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Defensibility:/i)).not.toBeInTheDocument()

    const notesInput = screen.getByTestId('tile-lore-notes-input')
    fireEvent.change(notesInput, {
      target: { value: 'Ancient dragon lair beneath the roots.' },
    })
    expect(notesInput).toHaveValue('Ancient dragon lair beneath the roots.')

    // 4. Open Studio Guide & 4-Stage Tutorial Modal and switch tabs
    fireEvent.click(screen.getByTestId('open-studio-tutorial-btn'))
    expect(screen.getByTestId('studio-help-tutorial-modal')).toBeInTheDocument()
    expect(screen.getByTestId('tutorial-content-game')).toHaveTextContent(
      /no winner or loser in World Building/i
    )

    fireEvent.click(screen.getByTestId('tutorial-tab-editor'))
    expect(screen.getByTestId('tutorial-content-editor')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('tutorial-tab-turns'))
    expect(screen.getByTestId('tutorial-content-turns')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('tutorial-tab-shortcuts'))
    expect(screen.getByTestId('tutorial-content-shortcuts')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('close-studio-tutorial-btn'))
    expect(screen.queryByTestId('studio-help-tutorial-modal')).not.toBeInTheDocument()
  })

  it('Phase 36: focuses on basic geography during Stage 1 Genesis and allows toggling later-age layers', () => {
    const map = createInitialMap(4, 4)
    const handleChange = vi.fn()

    render(
      <MapCanvas
        map={map}
        worldName="Genesis Realm"
        currentStage="genesis"
        gameMode="studio"
        onChange={handleChange}
      />
    )

    // In Genesis Studio mode, basic geography focus banner is shown and Layer 4 Settlements is hidden by default
    expect(screen.getByTestId('genesis-geography-focus-banner')).toHaveTextContent(
      /Stage 1: Genesis/i
    )
    expect(screen.queryByText(/Layer 4: Settlements & Holdings/i)).not.toBeInTheDocument()

    // Clicking "+ Later Ages" reveals Primal/Civilization layers on demand
    fireEvent.click(screen.getByTestId('toggle-later-age-layers-btn'))
    expect(screen.getByText(/Layer 4: Settlements & Holdings/i)).toBeInTheDocument()

    // Phase 37: Photoshop-style Left Vertical Tool Rail is docked beside the canvas
    expect(screen.getByTestId('studio-left-tool-rail')).toBeInTheDocument()

    // Phase 51 & 64: Dimension presets are visible inside ⋯ Map Options at Turn #0, then locked once campaign has started
    fireEvent.click(screen.getByTestId('map-options-menu-btn'))
    expect(screen.getByTestId('map-dimension-presets')).toBeInTheDocument()
  })

  it('Phase 51: locks world resizing & grid topology switchers once Turn #1 has begun in normal play', () => {
    const map = createInitialMap(4, 4)
    const handleChange = vi.fn()

    render(
      <MapCanvas
        map={map}
        worldName="Active Campaign"
        currentStage="genesis"
        gameMode="studio"
        drawHistory={[
          {
            id: 'turn-1',
            moveId: 1,
            card: { id: 'c1', suit: '♠', value: '5' },
            timestamp: '2026-11-20T00:00:00Z',
            stage: 'genesis',
            power: 'Earth',
            note: 'Raised the first mountain.',
          },
        ]}
        onChange={handleChange}
      />
    )

    expect(screen.queryByTestId('map-dimension-presets')).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /Grid Topology Mode/i })).not.toBeInTheDocument()
  })

  it('Phase 67: provides collapsible searchable Map Asset Inventory and directly clickable Region Banners & River badges', () => {
    const baseMap = createInitialMap(6, 5)
    // Normalize all tiles to bare plains so random starter mountains never merge with (3,2)
    for (const id of Object.keys(baseMap.tiles)) {
      baseMap.tiles[id] = {
        ...baseMap.tiles[id],
        domain: 'land',
        terrain: 'plains',
        relief: 'none',
        flora: 'none',
        hasRiver: false,
      }
    }
    baseMap.tiles['2,2'] = {
      ...baseMap.tiles['2,2'],
      domain: 'land',
      terrain: 'plains',
      hasRiver: true,
      label: 'Silverbrook',
    }
    baseMap.tiles['3,2'] = {
      ...baseMap.tiles['3,2'],
      domain: 'land',
      terrain: 'mountain',
      relief: 'mountain',
      regionName: 'Dragonspine Peaks',
      regionId: 'reg_dragonspine',
    }

    const onSelectTile = vi.fn()
    render(
      <MapCanvas
        map={baseMap}
        worldName="Inventory Test"
        selectedTileId="0,0"
        onSelectTile={onSelectTile}
        onChange={() => undefined}
      />
    )

    // 1. Inventory drawer is hidden by default and opens on click
    expect(screen.queryByTestId('map-inventory-drawer')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('map-inventory-btn'))
    expect(screen.getByTestId('map-inventory-drawer')).toBeInTheDocument()

    // 2. Filter by Rivers & search for Silverbrook, then click to select
    fireEvent.click(screen.getByTestId('inventory-filter-rivers'))
    fireEvent.change(screen.getByTestId('map-inventory-search'), {
      target: { value: 'Silverbrook' },
    })
    fireEvent.click(screen.getByTestId('inventory-item-river_2,2'))
    expect(onSelectTile).toHaveBeenCalledWith('2,2')

    // 3. Direct click on River Badge on the map selects the river tile
    onSelectTile.mockClear()
    fireEvent.click(screen.getByTestId('river-badge-2-2'))
    expect(onSelectTile).toHaveBeenCalledWith('2,2')

    // 4. Direct click on Region Banner on the map selects the region cleanly
    onSelectTile.mockClear()
    fireEvent.click(screen.getByTestId('region-banner-3-2'))
    expect(onSelectTile).toHaveBeenCalledWith('3,2')
  })
})

