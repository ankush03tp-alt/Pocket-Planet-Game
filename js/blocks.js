// Block system for building and mining

class BlockSystem {
    constructor(planet, scene, world) {
        this.planet = planet;
        this.scene = scene;
        this.world = world;
        
        // Block storage
        this.blocks = new Map(); // Position key -> block data
        this.blockMeshes = new Map(); // Position key -> THREE.Mesh
        this.blockBodies = new Map(); // Position key -> CANNON.Body
        
        // Block types
        this.blockTypes = {
            DIRT: {
                id: 'dirt',
                name: 'Dirt',
                color: 0x8B4513,
                hardness: 1,
                tool: null,
                drops: ['dirt']
            },
            STONE: {
                id: 'stone',
                name: 'Stone',
                color: 0x696969,
                hardness: 3,
                tool: 'pickaxe',
                drops: ['stone']
            },
            WOOD: {
                id: 'wood',
                name: 'Wood',
                color: 0xDEB887,
                hardness: 2,
                tool: 'axe',
                drops: ['wood']
            },
            SAND: {
                id: 'sand',
                name: 'Sand',
                color: 0xF4A460,
                hardness: 0.5,
                tool: null,
                drops: ['sand']
            },
            GRASS: {
                id: 'grass',
                name: 'Grass Block',
                color: 0x228B22,
                hardness: 1,
                tool: null,
                drops: ['dirt']
            },
            WATER: {
                id: 'water',
                name: 'Water',
                color: 0x4169E1,
                hardness: 0,
                tool: null,
                drops: [],
                transparent: true
            }
        };
        
        // Grid settings
        this.blockSize = 1;
        this.gridSnap = true;
        
        // Raycaster for block interaction
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        
        // Currently selected block type
        this.selectedBlockType = 'DIRT';
        
        // Mining/building state
        this.isBuilding = false;
        this.isMining = false;
        this.buildCooldown = 0;
        this.mineCooldown = 0;
        
        this.init();
    }
    
    init() {
        this.createBlockGeometries();
        this.generateInitialBlocks();
    }
    
    createBlockGeometries() {
        // Create reusable geometries for different block types
        this.blockGeometry = new THREE.BoxGeometry(this.blockSize, this.blockSize, this.blockSize);
        
        // Create materials for each block type
        this.blockMaterials = {};
        Object.keys(this.blockTypes).forEach(type => {
            const blockType = this.blockTypes[type];
            this.blockMaterials[type] = new THREE.MeshLambertMaterial({
                color: blockType.color,
                transparent: blockType.transparent || false,
                opacity: blockType.transparent ? 0.7 : 1.0
            });
        });
    }
    
    generateInitialBlocks() {
        // Generate some initial blocks on the planet surface for testing
        const numBlocks = 50;
        
        for (let i = 0; i < numBlocks; i++) {
            // Random position on planet surface
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            const surfacePos = Utils.sphericalToCartesian(this.planet.radius, theta, phi);
            
            // Snap to grid
            const gridPos = this.snapToGrid(surfacePos);
            
            // Choose random block type
            const blockTypes = ['DIRT', 'STONE', 'WOOD', 'SAND'];
            const randomType = Utils.getRandomElement(blockTypes);
            
            this.placeBlock(gridPos, randomType);
        }
    }
    
    snapToGrid(position) {
        // Snap position to the nearest grid point on planet surface
        const direction = position.clone().normalize();
        const distance = this.planet.radius + this.blockSize / 2;
        return direction.multiplyScalar(distance);
    }
    
    getBlockKey(position) {
        // Create a unique key for block position
        const x = Math.round(position.x * 10) / 10;
        const y = Math.round(position.y * 10) / 10;
        const z = Math.round(position.z * 10) / 10;
        return `${x},${y},${z}`;
    }
    
    placeBlock(position, blockType) {
        const key = this.getBlockKey(position);
        
        // Don't place if block already exists
        if (this.blocks.has(key)) {
            return false;
        }
        
        // Create block data
        const blockData = {
            type: blockType,
            position: position.clone(),
            health: this.blockTypes[blockType].hardness * 10,
            maxHealth: this.blockTypes[blockType].hardness * 10
        };
        
        // Create visual mesh
        const mesh = new THREE.Mesh(
            this.blockGeometry,
            this.blockMaterials[blockType].clone()
        );
        mesh.position.copy(position);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { blockKey: key, blockType: blockType };
        
        // Orient block to planet surface
        const surfaceNormal = this.planet.getSurfaceNormal(position);
        mesh.lookAt(position.clone().add(surfaceNormal));
        
        // Create physics body (if physics is available)
        let body = null;
        if (this.world && typeof CANNON !== 'undefined') {
            const shape = new CANNON.Box(new CANNON.Vec3(
                this.blockSize / 2,
                this.blockSize / 2,
                this.blockSize / 2
            ));
            body = new CANNON.Body({ mass: 0 }); // Static blocks
            body.addShape(shape);
            body.position.copy(position);
            this.world.add(body);
        }
        
        // Store references
        this.blocks.set(key, blockData);
        this.blockMeshes.set(key, mesh);
        this.blockBodies.set(key, body);
        
        // Add to scene and physics world
        this.scene.add(mesh);
        if (body) {
            // Physics body already added to world above
        }
        
        return true;
    }
    
    removeBlock(position) {
        const key = this.getBlockKey(position);
        
        if (!this.blocks.has(key)) {
            return null;
        }
        
        const blockData = this.blocks.get(key);
        const mesh = this.blockMeshes.get(key);
        const body = this.blockBodies.get(key);
        
        // Remove from scene and physics world
        if (mesh) {
            this.scene.remove(mesh);
            mesh.geometry.dispose();
            mesh.material.dispose();
        }
        
        if (body && this.world) {
            this.world.remove(body);
        }
        
        // Remove from storage
        this.blocks.delete(key);
        this.blockMeshes.delete(key);
        this.blockBodies.delete(key);
        
        // Return drops
        const blockType = this.blockTypes[blockData.type];
        return blockType.drops || [];
    }
    
    damageBlock(position, damage) {
        const key = this.getBlockKey(position);
        const blockData = this.blocks.get(key);
        
        if (!blockData) return false;
        
        blockData.health -= damage;
        
        // Update visual feedback (crack texture, color change, etc.)
        const mesh = this.blockMeshes.get(key);
        if (mesh) {
            const healthPercent = blockData.health / blockData.maxHealth;
            const material = mesh.material;
            
            // Darken the block as it takes damage
            const originalColor = this.blockTypes[blockData.type].color;
            const damagedColor = new THREE.Color(originalColor).multiplyScalar(0.5 + healthPercent * 0.5);
            material.color.copy(damagedColor);
        }
        
        // Remove block if health reaches zero
        if (blockData.health <= 0) {
            return this.removeBlock(position);
        }
        
        return false;
    }
    
    getBlockAt(position) {
        const key = this.getBlockKey(position);
        return this.blocks.get(key) || null;
    }
    
    handleLeftClick(camera, event) {
        // Mining/breaking blocks
        if (this.mineCooldown > 0) return;
        
        const intersectedBlock = this.getIntersectedBlock(camera, event);
        if (intersectedBlock) {
            const drops = this.damageBlock(intersectedBlock.position, 5);
            
            if (drops) {
                // Add drops to player inventory
                console.log('Block broken! Drops:', drops);
                // TODO: Add to inventory system
            }
            
            this.mineCooldown = 0.2; // 200ms cooldown
        }
    }
    
    handleRightClick(camera, event) {
        // Placing blocks
        if (this.buildCooldown > 0) return;
        
        const buildPosition = this.getBuildPosition(camera, event);
        if (buildPosition) {
            if (this.placeBlock(buildPosition, this.selectedBlockType)) {
                console.log('Block placed!');
                // TODO: Remove from inventory
                this.buildCooldown = 0.2; // 200ms cooldown
            }
        }
    }
    
    getIntersectedBlock(camera, event) {
        // Update mouse coordinates
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
        
        // Cast ray from camera
        this.raycaster.setFromCamera(this.mouse, camera);
        
        // Get all block meshes
        const blockMeshes = Array.from(this.blockMeshes.values());
        const intersects = this.raycaster.intersectObjects(blockMeshes);
        
        if (intersects.length > 0) {
            const intersect = intersects[0];
            const mesh = intersect.object;
            const blockKey = mesh.userData.blockKey;
            const blockData = this.blocks.get(blockKey);
            
            return {
                position: blockData.position,
                blockData: blockData,
                mesh: mesh,
                intersect: intersect
            };
        }
        
        return null;
    }
    
    getBuildPosition(camera, event) {
        // Get the position where a new block should be placed
        const intersectedBlock = this.getIntersectedBlock(camera, event);
        
        if (intersectedBlock) {
            // Place block adjacent to the intersected block
            const normal = intersectedBlock.intersect.face.normal.clone();
            normal.transformDirection(intersectedBlock.mesh.matrixWorld);
            
            const buildPos = intersectedBlock.position.clone();
            buildPos.add(normal.multiplyScalar(this.blockSize));
            
            return this.snapToGrid(buildPos);
        } else {
            // Cast ray to planet surface
            this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
            
            this.raycaster.setFromCamera(this.mouse, camera);
            const intersects = this.raycaster.intersectObject(this.planet.mesh);
            
            if (intersects.length > 0) {
                const intersect = intersects[0];
                const surfacePos = intersect.point.clone();
                const normal = intersect.face.normal.clone();
                normal.transformDirection(this.planet.mesh.matrixWorld);
                
                // Place block slightly above surface
                surfacePos.add(normal.multiplyScalar(this.blockSize));
                return this.snapToGrid(surfacePos);
            }
        }
        
        return null;
    }
    
    setSelectedBlockType(blockType) {
        if (this.blockTypes[blockType]) {
            this.selectedBlockType = blockType;
            console.log('Selected block type:', blockType);
        }
    }
    
    getAvailableBlockTypes() {
        return Object.keys(this.blockTypes);
    }
    
    update(deltaTime) {
        // Update cooldowns
        if (this.buildCooldown > 0) {
            this.buildCooldown -= deltaTime;
        }
        
        if (this.mineCooldown > 0) {
            this.mineCooldown -= deltaTime;
        }
        
        // Update block animations or effects here
        this.updateBlockEffects(deltaTime);
    }
    
    updateBlockEffects(deltaTime) {
        // Add any block-specific effects like water flow, grass growth, etc.
        this.blocks.forEach((blockData, key) => {
            if (blockData.type === 'WATER') {
                // Animate water blocks
                const mesh = this.blockMeshes.get(key);
                if (mesh) {
                    mesh.material.opacity = 0.7 + Math.sin(Date.now() * 0.001) * 0.1;
                }
            }
        });
    }
    
    // Chunk system for performance (future enhancement)
    getChunkKey(position) {
        const chunkSize = 16;
        const x = Math.floor(position.x / chunkSize);
        const y = Math.floor(position.y / chunkSize);
        const z = Math.floor(position.z / chunkSize);
        return `${x},${y},${z}`;
    }
    
    // Save/Load system
    getSaveData() {
        const blockData = {};
        
        this.blocks.forEach((data, key) => {
            blockData[key] = {
                type: data.type,
                position: {
                    x: data.position.x,
                    y: data.position.y,
                    z: data.position.z
                },
                health: data.health,
                maxHealth: data.maxHealth
            };
        });
        
        return {
            blocks: blockData,
            selectedBlockType: this.selectedBlockType
        };
    }
    
    loadSaveData(data) {
        // Clear existing blocks
        this.clearAllBlocks();
        
        // Load blocks
        if (data.blocks) {
            Object.keys(data.blocks).forEach(key => {
                const blockData = data.blocks[key];
                const position = new THREE.Vector3(
                    blockData.position.x,
                    blockData.position.y,
                    blockData.position.z
                );
                
                if (this.placeBlock(position, blockData.type)) {
                    // Restore health
                    const restoredBlock = this.blocks.get(key);
                    if (restoredBlock) {
                        restoredBlock.health = blockData.health;
                        restoredBlock.maxHealth = blockData.maxHealth;
                    }
                }
            });
        }
        
        // Restore selected block type
        if (data.selectedBlockType) {
            this.selectedBlockType = data.selectedBlockType;
        }
    }
    
    clearAllBlocks() {
        // Remove all blocks from scene and physics world
        this.blockMeshes.forEach(mesh => {
            this.scene.remove(mesh);
            mesh.geometry.dispose();
            mesh.material.dispose();
        });
        
        this.blockBodies.forEach(body => {
            if (body && this.world) {
                this.world.remove(body);
            }
        });
        
        // Clear storage
        this.blocks.clear();
        this.blockMeshes.clear();
        this.blockBodies.clear();
    }
    
    // Utility methods
    getBlockCount() {
        return this.blocks.size;
    }
    
    getBlocksInRadius(center, radius) {
        const blocksInRadius = [];
        
        this.blocks.forEach((blockData, key) => {
            const distance = center.distanceTo(blockData.position);
            if (distance <= radius) {
                blocksInRadius.push({
                    key: key,
                    data: blockData,
                    distance: distance
                });
            }
        });
        
        return blocksInRadius.sort((a, b) => a.distance - b.distance);
    }
}

// Export for use in other modules
window.BlockSystem = BlockSystem;

