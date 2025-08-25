// Main game class that coordinates all systems

class Game {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.canvas = null;
        
        // Game objects
        this.planet = null;
        this.player = null;
        this.blocks = null;
        this.inventory = null;
        this.crafting = null;
        this.ui = null;
        
        // Game state
        this.isRunning = false;
        this.isPaused = false;
        this.isLoading = true;
        this.gameTime = 0;
        this.dayDuration = 120; // 2 minutes per day
        
        // Performance tracking
        this.lastTime = 0;
        this.frameCount = 0;
        this.fps = 0;
        
        // Input handling
        this.keys = {};
        this.mouse = { x: 0, y: 0, buttons: {} };
        this.touch = { active: false, x: 0, y: 0 };
        
        // Physics world
        this.world = null;
        
        this.init();
    }
    
    async init() {
        try {
            console.log('Initializing Pocket Planet...');
            
            // Setup Three.js
            this.setupRenderer();
            this.setupScene();
            this.setupCamera();
            this.setupLighting();
            
            // Setup physics
            this.setupPhysics();
            
            // Create game objects
            await this.createGameObjects();
            
            // Setup input handlers
            this.setupInputHandlers();
            
            // Setup UI
            this.setupUI();
            
            // Start the game loop
            this.start();
            
            console.log('Pocket Planet initialized successfully!');
        } catch (error) {
            console.error('Failed to initialize game:', error);
            this.showError('Failed to load the game. Please refresh and try again.');
        }
    }
    
    setupRenderer() {
        this.canvas = document.getElementById('game-canvas');
        
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false
        });
        
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        
        // Handle window resize
        window.addEventListener('resize', () => this.onWindowResize());
    }
    
    setupScene() {
        this.scene = new THREE.Scene();
        
        // Set background to space-like gradient
        this.scene.background = new THREE.Color(0x000011);
        
        // Add fog for atmosphere effect
        this.scene.fog = new THREE.Fog(0x000011, 100, 300);
    }
    
    setupCamera() {
        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        
        this.camera.position.set(0, 0, 100);
        this.camera.lookAt(0, 0, 0);
    }
    
    setupLighting() {
        // Ambient light for general illumination
        const ambientLight = new THREE.AmbientLight(0x404040, 0.3);
        this.scene.add(ambientLight);
        
        // Directional light (sun)
        this.sunLight = new THREE.DirectionalLight(0xffffff, 1.0);
        this.sunLight.position.set(100, 100, 50);
        this.sunLight.castShadow = true;
        
        // Configure shadow properties
        this.sunLight.shadow.mapSize.width = 2048;
        this.sunLight.shadow.mapSize.height = 2048;
        this.sunLight.shadow.camera.near = 0.5;
        this.sunLight.shadow.camera.far = 500;
        this.sunLight.shadow.camera.left = -100;
        this.sunLight.shadow.camera.right = 100;
        this.sunLight.shadow.camera.top = 100;
        this.sunLight.shadow.camera.bottom = -100;
        
        this.scene.add(this.sunLight);
        
        // Point light for night time
        this.moonLight = new THREE.PointLight(0x4444ff, 0.2, 200);
        this.moonLight.position.set(-100, 50, -50);
        this.scene.add(this.moonLight);
    }
    
    setupPhysics() {
        // Create Cannon.js physics world (optional)
        if (typeof CANNON !== 'undefined') {
            this.world = new CANNON.World();
            this.world.gravity.set(0, 0, 0); // Custom gravity toward planet center
            this.world.broadphase = new CANNON.NaiveBroadphase();
            this.world.solver.iterations = 10;
            
            // Add default contact material
            const defaultMaterial = new CANNON.Material('default');
            const defaultContactMaterial = new CANNON.ContactMaterial(
                defaultMaterial,
                defaultMaterial,
                {
                    friction: 0.4,
                    restitution: 0.3
                }
            );
            this.world.addContactMaterial(defaultContactMaterial);
            console.log('Physics enabled with Cannon.js');
        } else {
            console.warn('Cannon.js not available, physics disabled');
            this.world = null;
        }
    }
    
    async createGameObjects() {
        // Create planet
        this.planet = new Planet(50, 64);
        this.scene.add(this.planet.mesh);
        
        // Add atmosphere and clouds
        const atmosphere = this.planet.addAtmosphere();
        const clouds = this.planet.createClouds();
        this.scene.add(atmosphere);
        this.scene.add(clouds);
        
        // Create player (will be implemented in player.js)
        this.player = new Player(this.planet, this.camera, this.world);
        this.scene.add(this.player.mesh);
        
        // Create block system
        this.blocks = new BlockSystem(this.planet, this.scene, this.world);
        
        // Create inventory system
        this.inventory = new Inventory();
        
        // Create crafting system
        this.crafting = new Crafting(this.inventory);
        
        // Create UI system
        this.ui = new UI(this);
        
        // Add some stars in the background
        this.createStarField();
    }
    
    createStarField() {
        const starGeometry = new THREE.BufferGeometry();
        const starCount = 1000;
        const positions = new Float32Array(starCount * 3);
        
        for (let i = 0; i < starCount * 3; i += 3) {
            // Create stars in a sphere around the scene
            const radius = 400 + Math.random() * 200;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            
            positions[i] = radius * Math.sin(phi) * Math.cos(theta);
            positions[i + 1] = radius * Math.cos(phi);
            positions[i + 2] = radius * Math.sin(phi) * Math.sin(theta);
        }
        
        starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        
        const starMaterial = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 2,
            sizeAttenuation: false
        });
        
        const stars = new THREE.Points(starGeometry, starMaterial);
        this.scene.add(stars);
    }
    
    setupInputHandlers() {
        // Keyboard events
        document.addEventListener('keydown', (event) => this.onKeyDown(event));
        document.addEventListener('keyup', (event) => this.onKeyUp(event));
        
        // Mouse events
        this.canvas.addEventListener('mousedown', (event) => this.onMouseDown(event));
        this.canvas.addEventListener('mouseup', (event) => this.onMouseUp(event));
        this.canvas.addEventListener('mousemove', (event) => this.onMouseMove(event));
        this.canvas.addEventListener('wheel', (event) => this.onMouseWheel(event));
        
        // Touch events for mobile
        this.canvas.addEventListener('touchstart', (event) => this.onTouchStart(event));
        this.canvas.addEventListener('touchend', (event) => this.onTouchEnd(event));
        this.canvas.addEventListener('touchmove', (event) => this.onTouchMove(event));
        
        // Prevent context menu
        this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    }
    
    setupUI() {
        // Hide loading screen
        setTimeout(() => {
            const loadingScreen = document.getElementById('loading-screen');
            loadingScreen.style.opacity = '0';
            setTimeout(() => {
                loadingScreen.style.display = 'none';
                this.isLoading = false;
            }, 500);
        }, 2000);
    }
    
    start() {
        this.isRunning = true;
        this.lastTime = performance.now();
        this.gameLoop();
    }
    
    gameLoop() {
        if (!this.isRunning) return;
        
        const currentTime = performance.now();
        const deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;
        
        // Update FPS counter
        this.frameCount++;
        if (this.frameCount % 60 === 0) {
            this.fps = Math.round(1 / deltaTime);
        }
        
        if (!this.isPaused && !this.isLoading) {
            this.update(deltaTime);
        }
        
        this.render();
        
        requestAnimationFrame(() => this.gameLoop());
    }
    
    update(deltaTime) {
        // Update game time
        this.gameTime += deltaTime;
        
        // Update day/night cycle
        this.updateDayNightCycle();
        
        // Update physics
        if (this.world) {
            this.world.step(deltaTime);
        }
        
        // Update game objects
        if (this.planet) this.planet.update(deltaTime);
        if (this.player) this.player.update(deltaTime, this.keys);
        if (this.blocks) this.blocks.update(deltaTime);
        if (this.ui) this.ui.update(deltaTime);
        
        // Handle input
        this.handleInput(deltaTime);
    }
    
    updateDayNightCycle() {
        const dayProgress = (this.gameTime % this.dayDuration) / this.dayDuration;
        const sunAngle = dayProgress * Math.PI * 2;
        
        // Update sun position
        const sunDistance = 150;
        this.sunLight.position.x = Math.cos(sunAngle) * sunDistance;
        this.sunLight.position.y = Math.sin(sunAngle) * sunDistance;
        
        // Update lighting intensity based on time of day
        const sunHeight = Math.sin(sunAngle);
        const dayIntensity = Math.max(0, sunHeight);
        const nightIntensity = Math.max(0, -sunHeight * 0.3);
        
        this.sunLight.intensity = dayIntensity;
        this.moonLight.intensity = nightIntensity;
        
        // Update sky color
        const skyColor = new THREE.Color();
        if (dayIntensity > 0) {
            // Day colors
            skyColor.setHSL(0.6, 0.8, 0.1 + dayIntensity * 0.4);
        } else {
            // Night colors
            skyColor.setHSL(0.7, 0.9, 0.05 + nightIntensity * 0.1);
        }
        
        this.scene.background = skyColor;
        this.scene.fog.color = skyColor;
    }
    
    handleInput(deltaTime) {
        // Handle continuous key presses
        if (this.keys['Escape'] && !this.ui.isMenuOpen()) {
            this.togglePause();
            this.keys['Escape'] = false; // Prevent repeated triggering
        }
        
        if (this.keys['Tab'] && !this.ui.isInventoryOpen()) {
            this.ui.toggleInventory();
            this.keys['Tab'] = false;
        }
    }
    
    render() {
        this.renderer.render(this.scene, this.camera);
    }
    
    // Event handlers
    onKeyDown(event) {
        this.keys[event.code] = true;
        
        // Prevent default behavior for game keys
        if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Tab'].includes(event.code)) {
            event.preventDefault();
        }
    }
    
    onKeyUp(event) {
        this.keys[event.code] = false;
    }
    
    onMouseDown(event) {
        this.mouse.buttons[event.button] = true;
        
        if (event.button === 0) { // Left click
            this.handleLeftClick(event);
        } else if (event.button === 2) { // Right click
            this.handleRightClick(event);
        }
    }
    
    onMouseUp(event) {
        this.mouse.buttons[event.button] = false;
    }
    
    onMouseMove(event) {
        this.mouse.x = event.clientX;
        this.mouse.y = event.clientY;
        
        if (this.player) {
            this.player.handleMouseMove(event);
        }
    }
    
    onMouseWheel(event) {
        if (this.player) {
            this.player.handleMouseWheel(event);
        }
    }
    
    onTouchStart(event) {
        event.preventDefault();
        this.touch.active = true;
        const touch = event.touches[0];
        this.touch.x = touch.clientX;
        this.touch.y = touch.clientY;
    }
    
    onTouchEnd(event) {
        event.preventDefault();
        this.touch.active = false;
    }
    
    onTouchMove(event) {
        event.preventDefault();
        if (this.touch.active) {
            const touch = event.touches[0];
            this.touch.x = touch.clientX;
            this.touch.y = touch.clientY;
        }
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    
    handleLeftClick(event) {
        // Mining/breaking blocks
        if (this.blocks) {
            this.blocks.handleLeftClick(this.camera, event);
        }
    }
    
    handleRightClick(event) {
        // Placing blocks
        if (this.blocks) {
            this.blocks.handleRightClick(this.camera, event);
        }
    }
    
    // Game state management
    togglePause() {
        this.isPaused = !this.isPaused;
        if (this.ui) {
            this.ui.togglePauseMenu();
        }
    }
    
    saveGame() {
        const saveData = {
            gameTime: this.gameTime,
            playerData: this.player ? this.player.getSaveData() : null,
            inventoryData: this.inventory ? this.inventory.getSaveData() : null,
            blockData: this.blocks ? this.blocks.getSaveData() : null,
            planetData: this.planet ? this.planet.getTerrainData() : null,
            timestamp: Date.now()
        };
        
        if (Utils.saveToStorage('pocketPlanetSave', saveData)) {
            console.log('Game saved successfully!');
            if (this.ui) this.ui.showMessage('Game saved!');
        } else {
            console.error('Failed to save game');
            if (this.ui) this.ui.showMessage('Failed to save game');
        }
    }
    
    loadGame() {
        const saveData = Utils.loadFromStorage('pocketPlanetSave');
        
        if (saveData) {
            try {
                this.gameTime = saveData.gameTime || 0;
                
                if (this.player && saveData.playerData) {
                    this.player.loadSaveData(saveData.playerData);
                }
                
                if (this.inventory && saveData.inventoryData) {
                    this.inventory.loadSaveData(saveData.inventoryData);
                }
                
                if (this.blocks && saveData.blockData) {
                    this.blocks.loadSaveData(saveData.blockData);
                }
                
                if (this.planet && saveData.planetData) {
                    this.planet.loadTerrainData(saveData.planetData);
                }
                
                console.log('Game loaded successfully!');
                if (this.ui) this.ui.showMessage('Game loaded!');
            } catch (error) {
                console.error('Failed to load game:', error);
                if (this.ui) this.ui.showMessage('Failed to load game');
            }
        } else {
            console.log('No save data found');
            if (this.ui) this.ui.showMessage('No save data found');
        }
    }
    
    showError(message) {
        const loadingScreen = document.getElementById('loading-screen');
        loadingScreen.innerHTML = `
            <h1>Error</h1>
            <p>${message}</p>
            <button onclick="location.reload()">Reload Game</button>
        `;
    }
    
    // Cleanup
    destroy() {
        this.isRunning = false;
        
        if (this.renderer) {
            this.renderer.dispose();
        }
        
        // Remove event listeners
        document.removeEventListener('keydown', this.onKeyDown);
        document.removeEventListener('keyup', this.onKeyUp);
        window.removeEventListener('resize', this.onWindowResize);
    }
}

// Export for use in other modules
window.Game = Game;

