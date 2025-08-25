// Planet generation and management

class Planet {
    constructor(radius = 50, segments = 64) {
        this.radius = radius;
        this.segments = segments;
        this.mesh = null;
        this.terrainData = new Map(); // Store terrain height and type data
        this.biomes = {
            GRASS: { color: 0x4a7c59, height: 0.0 },
            STONE: { color: 0x666666, height: 0.3 },
            SAND: { color: 0xc2b280, height: -0.2 },
            SNOW: { color: 0xffffff, height: 0.6 },
            WATER: { color: 0x4a90e2, height: -0.4 }
        };
        
        this.init();
    }
    
    init() {
        this.createPlanetMesh();
        this.generateTerrain();
        this.applyTerrainColors();
    }
    
    createPlanetMesh() {
        // Create sphere geometry with some noise for natural look
        const geometry = Utils.createSphereGeometry(this.radius, this.segments);
        
        // Create material with vertex colors
        const material = new THREE.MeshLambertMaterial({
            vertexColors: THREE.VertexColors
        });
        
        // Set flat shading if available
        if (material.flatShading !== undefined) {
            material.flatShading = true;
        }
        
        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.name = 'planet';
        
        // Enable shadows
        this.mesh.receiveShadow = true;
        this.mesh.castShadow = true;
    }
    
    generateTerrain() {
        const positions = this.mesh.geometry.attributes.position.array;
        const colors = [];
        
        // Generate terrain data for each vertex
        for (let i = 0; i < positions.length; i += 3) {
            const x = positions[i];
            const y = positions[i + 1];
            const z = positions[i + 2];
            
            // Convert to spherical coordinates for noise sampling
            const spherical = Utils.cartesianToSpherical(x, y, z);
            
            // Generate height using fractal noise
            const heightNoise = Utils.fbm(
                spherical.theta * 4,
                spherical.phi * 4,
                0,
                4,
                0.5
            );
            
            // Generate temperature based on latitude (phi)
            const temperature = Math.cos(spherical.phi - Math.PI / 2);
            
            // Generate moisture using different noise
            const moisture = Utils.fbm(
                spherical.theta * 2,
                spherical.phi * 2,
                100,
                3,
                0.6
            );
            
            // Determine biome based on height, temperature, and moisture
            const biome = this.determineBiome(heightNoise, temperature, moisture);
            
            // Store terrain data
            const key = `${Math.round(x * 100)},${Math.round(y * 100)},${Math.round(z * 100)}`;
            this.terrainData.set(key, {
                height: heightNoise,
                temperature,
                moisture,
                biome,
                position: new THREE.Vector3(x, y, z)
            });
            
            // Set vertex color based on biome
            const color = new THREE.Color(this.biomes[biome].color);
            
            // Add some variation to the color
            const variation = 0.1;
            color.r += (Math.random() - 0.5) * variation;
            color.g += (Math.random() - 0.5) * variation;
            color.b += (Math.random() - 0.5) * variation;
            
            colors.push(color.r, color.g, color.b);
        }
        
        // Apply colors to geometry
        this.mesh.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    }
    
    determineBiome(height, temperature, moisture) {
        // Simple biome determination logic
        if (height < -0.3) return 'WATER';
        if (height < -0.1 && moisture > 0.2) return 'SAND';
        if (temperature < -0.3) return 'SNOW';
        if (height > 0.4) return 'STONE';
        if (moisture > 0.0) return 'GRASS';
        return 'SAND';
    }
    
    applyTerrainColors() {
        // Additional color processing can be done here
        this.mesh.geometry.attributes.color.needsUpdate = true;
    }
    
    // Get terrain info at a specific world position
    getTerrainAt(worldPosition) {
        const key = `${Math.round(worldPosition.x * 100)},${Math.round(worldPosition.y * 100)},${Math.round(worldPosition.z * 100)}`;
        return this.terrainData.get(key) || null;
    }
    
    // Get surface normal at a position (for gravity direction)
    getSurfaceNormal(position) {
        // For a sphere, the normal is just the normalized position vector
        return position.clone().normalize();
    }
    
    // Get the closest surface point to a given position
    getClosestSurfacePoint(position) {
        const direction = position.clone().normalize();
        return direction.multiplyScalar(this.radius);
    }
    
    // Check if a position is inside the planet
    isInsidePlanet(position) {
        return position.length() < this.radius;
    }
    
    // Get height above surface at a position
    getHeightAboveSurface(position) {
        return position.length() - this.radius;
    }
    
    // Add some dynamic elements to the planet
    addAtmosphere() {
        const atmosphereGeometry = new THREE.SphereGeometry(this.radius * 1.1, 32, 32);
        const atmosphereMaterial = new THREE.MeshBasicMaterial({
            color: 0x87ceeb,
            transparent: true,
            opacity: 0.1,
            side: THREE.BackSide
        });
        
        const atmosphere = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
        atmosphere.name = 'atmosphere';
        
        return atmosphere;
    }
    
    // Create clouds around the planet
    createClouds() {
        const cloudGeometry = new THREE.SphereGeometry(this.radius * 1.05, 32, 32);
        const cloudMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.3,
            alphaMap: this.generateCloudTexture()
        });
        
        const clouds = new THREE.Mesh(cloudGeometry, cloudMaterial);
        clouds.name = 'clouds';
        
        return clouds;
    }
    
    generateCloudTexture() {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        
        const imageData = context.createImageData(size, size);
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            const x = (i / 4) % size;
            const y = Math.floor((i / 4) / size);
            
            const noise = Utils.fbm(x * 0.01, y * 0.01, 0, 4, 0.5);
            const alpha = Math.max(0, noise) * 255;
            
            data[i] = 255;     // R
            data[i + 1] = 255; // G
            data[i + 2] = 255; // B
            data[i + 3] = alpha; // A
        }
        
        context.putImageData(imageData, 0, 0);
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        
        return texture;
    }
    
    // Update planet (for animations, day/night cycle, etc.)
    update(deltaTime) {
        // Rotate clouds slowly
        if (this.mesh.parent) {
            const clouds = this.mesh.parent.getObjectByName('clouds');
            if (clouds) {
                clouds.rotation.y += deltaTime * 0.1;
            }
        }
    }
    
    // Get all terrain data (for saving)
    getTerrainData() {
        const data = {};
        this.terrainData.forEach((value, key) => {
            data[key] = {
                height: value.height,
                temperature: value.temperature,
                moisture: value.moisture,
                biome: value.biome,
                position: {
                    x: value.position.x,
                    y: value.position.y,
                    z: value.position.z
                }
            };
        });
        return data;
    }
    
    // Load terrain data (for loading saved games)
    loadTerrainData(data) {
        this.terrainData.clear();
        Object.keys(data).forEach(key => {
            const value = data[key];
            this.terrainData.set(key, {
                height: value.height,
                temperature: value.temperature,
                moisture: value.moisture,
                biome: value.biome,
                position: new THREE.Vector3(value.position.x, value.position.y, value.position.z)
            });
        });
    }
}

// Export for use in other modules
window.Planet = Planet;

