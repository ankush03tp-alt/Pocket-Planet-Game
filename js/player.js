// Player character with movement and camera controls

class Player {
    constructor(planet, camera, world) {
        this.planet = planet;
        this.camera = camera;
        this.world = world;
        
        // Player properties
        this.position = new THREE.Vector3(0, planet.radius + 2, 0);
        this.velocity = new THREE.Vector3();
        this.onGround = false;
        this.health = 100;
        this.energy = 100;
        
        // Movement settings
        this.moveSpeed = 15;
        this.jumpForce = 8;
        this.gravityStrength = 20;
        this.friction = 0.8;
        this.airResistance = 0.95;
        
        // Camera settings
        this.cameraDistance = 8;
        this.cameraHeight = 3;
        this.cameraAngle = { horizontal: 0, vertical: 0.3 };
        this.cameraSensitivity = 0.002;
        this.cameraLocked = false;
        
        // Input state
        this.movement = { forward: 0, right: 0 };
        this.mouseMovement = { x: 0, y: 0 };
        
        // Mobile controls
        this.joystick = null;
        this.isMobile = Utils.isMobile();
        
        this.init();
    }
    
    init() {
        this.createPlayerMesh();
        this.createPhysicsBody();
        this.setupCameraControls();
        this.setupMobileControls();
        this.updateCameraPosition();
    }
    
    createPlayerMesh() {
        // Simple cylinder-like player representation (CapsuleGeometry not available in older Three.js)
        const geometry = new THREE.CylinderGeometry(0.5, 0.5, 1.5, 8);
        const material = new THREE.MeshLambertMaterial({ color: 0x4CAF50 });
        
        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.mesh.position.copy(this.position);
        
        // Add a simple face indicator
        const faceGeometry = new THREE.SphereGeometry(0.2, 8, 8);
        const faceMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
        this.face = new THREE.Mesh(faceGeometry, faceMaterial);
        this.face.position.set(0, 0.5, 0.4);
        this.mesh.add(this.face);
    }
    
    createPhysicsBody() {
        // Create physics body for collision detection (if physics is available)
        if (this.world) {
            const shape = new CANNON.Cylinder(0.5, 0.5, 1.5, 8);
            this.body = new CANNON.Body({ mass: 1 });
            this.body.addShape(shape);
            this.body.position.copy(this.position);
            this.body.material = new CANNON.Material('player');
            
            // Prevent the body from rotating
            this.body.fixedRotation = true;
            this.body.updateMassProperties();
            
            this.world.add(this.body);
            console.log('Player physics body created');
        } else {
            console.log('Physics disabled, player using simplified movement');
            this.body = null;
        }
    }
    
    setupCameraControls() {
        if (!this.isMobile) {
            // Desktop: pointer lock controls
            this.canvas = document.getElementById('game-canvas');
            this.canvas.addEventListener('click', () => {
                if (!this.cameraLocked) {
                    this.canvas.requestPointerLock();
                }
            });
            
            document.addEventListener('pointerlockchange', () => {
                this.cameraLocked = document.pointerLockElement === this.canvas;
            });
        }
    }
    
    setupMobileControls() {
        if (this.isMobile) {
            // Setup virtual joystick for mobile
            const joystickContainer = document.getElementById('joystick-container');
            
            if (window.nipplejs && joystickContainer) {
                this.joystick = nipplejs.create({
                    zone: joystickContainer,
                    mode: 'static',
                    position: { left: '50%', top: '50%' },
                    color: 'white',
                    size: 100
                });
                
                this.joystick.on('move', (evt, data) => {
                    if (data.vector) {
                        this.movement.forward = -data.vector.y;
                        this.movement.right = data.vector.x;
                    }
                });
                
                this.joystick.on('end', () => {
                    this.movement.forward = 0;
                    this.movement.right = 0;
                });
            }
            
            // Setup mobile action buttons
            this.setupMobileButtons();
        }
    }
    
    setupMobileButtons() {
        const jumpBtn = document.getElementById('jump-btn');
        const mineBtn = document.getElementById('mine-btn');
        const buildBtn = document.getElementById('build-btn');
        
        if (jumpBtn) {
            jumpBtn.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.jump();
            });
        }
        
        if (mineBtn) {
            mineBtn.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.mine();
            });
        }
        
        if (buildBtn) {
            buildBtn.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.build();
            });
        }
    }
    
    update(deltaTime, keys) {
        this.handleInput(keys);
        this.updateMovement(deltaTime);
        this.updatePhysics(deltaTime);
        this.updateCameraPosition();
        this.updateMeshPosition();
        this.checkGroundContact();
    }
    
    handleInput(keys) {
        if (!this.isMobile) {
            // Desktop keyboard input
            this.movement.forward = 0;
            this.movement.right = 0;
            
            if (keys['KeyW']) this.movement.forward += 1;
            if (keys['KeyS']) this.movement.forward -= 1;
            if (keys['KeyA']) this.movement.right -= 1;
            if (keys['KeyD']) this.movement.right += 1;
            
            if (keys['Space']) {
                this.jump();
                keys['Space'] = false; // Prevent continuous jumping
            }
        }
        
        // Normalize movement vector
        const movementLength = Math.sqrt(
            this.movement.forward * this.movement.forward + 
            this.movement.right * this.movement.right
        );
        
        if (movementLength > 1) {
            this.movement.forward /= movementLength;
            this.movement.right /= movementLength;
        }
    }
    
    updateMovement(deltaTime) {
        if (this.movement.forward !== 0 || this.movement.right !== 0) {
            // Calculate movement direction relative to camera
            const cameraDirection = new THREE.Vector3();
            this.camera.getWorldDirection(cameraDirection);
            
            // Project camera direction onto the planet surface
            const surfaceNormal = this.planet.getSurfaceNormal(this.position);
            const forward = cameraDirection.clone().projectOnPlane(surfaceNormal).normalize();
            const right = forward.clone().cross(surfaceNormal).normalize();
            
            // Calculate movement vector
            const moveVector = new THREE.Vector3();
            moveVector.addScaledVector(forward, this.movement.forward);
            moveVector.addScaledVector(right, this.movement.right);
            moveVector.normalize();
            
            // Apply movement force
            const force = moveVector.multiplyScalar(this.moveSpeed * deltaTime);
            this.velocity.add(force);
        }
        
        // Apply friction
        if (this.onGround) {
            this.velocity.multiplyScalar(this.friction);
        } else {
            this.velocity.multiplyScalar(this.airResistance);
        }
    }
    
    updatePhysics(deltaTime) {
        // Apply custom gravity toward planet center
        const gravityDirection = this.planet.getSurfaceNormal(this.position).multiplyScalar(-1);
        const gravityForce = gravityDirection.multiplyScalar(this.gravityStrength * deltaTime);
        this.velocity.add(gravityForce);
        
        // Update position
        const deltaPosition = this.velocity.clone().multiplyScalar(deltaTime);
        this.position.add(deltaPosition);
        
        // Keep player on planet surface (basic collision)
        const distanceFromCenter = this.position.length();
        const minDistance = this.planet.radius + 1; // Player height
        
        if (distanceFromCenter < minDistance) {
            // Push player back to surface
            const surfacePosition = this.position.clone().normalize().multiplyScalar(minDistance);
            this.position.copy(surfacePosition);
            
            // Remove velocity component toward planet center
            const surfaceNormal = this.planet.getSurfaceNormal(this.position);
            const velocityTowardCenter = this.velocity.clone().projectOnVector(surfaceNormal.clone().multiplyScalar(-1));
            this.velocity.sub(velocityTowardCenter);
            
            this.onGround = true;
        } else {
            this.onGround = false;
        }
        
        // Update physics body position
        if (this.body) {
            this.body.position.copy(this.position);
            this.body.velocity.copy(this.velocity);
        }
    }
    
    updateCameraPosition() {
        // Calculate camera position based on player position and camera angles
        const surfaceNormal = this.planet.getSurfaceNormal(this.position);
        
        // Create camera offset
        const cameraOffset = new THREE.Vector3();
        
        // Horizontal rotation around surface normal
        const horizontalAxis = new THREE.Vector3(0, 1, 0).cross(surfaceNormal).normalize();
        const forwardDirection = surfaceNormal.clone().cross(horizontalAxis).normalize();
        
        // Apply horizontal rotation
        const rotatedForward = forwardDirection.clone();
        rotatedForward.applyAxisAngle(surfaceNormal, this.cameraAngle.horizontal);
        
        // Apply vertical rotation
        const rightAxis = rotatedForward.clone().cross(surfaceNormal).normalize();
        rotatedForward.applyAxisAngle(rightAxis, this.cameraAngle.vertical);
        
        // Position camera behind and above player
        cameraOffset.copy(rotatedForward).multiplyScalar(-this.cameraDistance);
        cameraOffset.addScaledVector(surfaceNormal, this.cameraHeight);
        
        // Set camera position and look at player
        this.camera.position.copy(this.position).add(cameraOffset);
        this.camera.lookAt(this.position);
        
        // Ensure camera up vector aligns with surface normal
        this.camera.up.copy(surfaceNormal);
    }
    
    updateMeshPosition() {
        // Update visual mesh position and orientation
        this.mesh.position.copy(this.position);
        
        // Orient player mesh to stand on planet surface
        const surfaceNormal = this.planet.getSurfaceNormal(this.position);
        this.mesh.lookAt(this.position.clone().add(surfaceNormal));
    }
    
    checkGroundContact() {
        // More sophisticated ground detection could be implemented here
        const heightAboveSurface = this.planet.getHeightAboveSurface(this.position);
        this.onGround = heightAboveSurface <= 1.1;
    }
    
    jump() {
        if (this.onGround) {
            const surfaceNormal = this.planet.getSurfaceNormal(this.position);
            const jumpVelocity = surfaceNormal.multiplyScalar(this.jumpForce);
            this.velocity.add(jumpVelocity);
            this.onGround = false;
        }
    }
    
    mine() {
        // Mining action - will be handled by block system
        console.log('Mining action');
    }
    
    build() {
        // Building action - will be handled by block system
        console.log('Building action');
    }
    
    handleMouseMove(event) {
        if (this.cameraLocked && !this.isMobile) {
            // Update camera angles based on mouse movement
            this.cameraAngle.horizontal -= event.movementX * this.cameraSensitivity;
            this.cameraAngle.vertical -= event.movementY * this.cameraSensitivity;
            
            // Clamp vertical angle
            this.cameraAngle.vertical = Utils.clamp(this.cameraAngle.vertical, -Math.PI / 3, Math.PI / 3);
        }
    }
    
    handleMouseWheel(event) {
        // Zoom camera in/out
        this.cameraDistance += event.deltaY * 0.01;
        this.cameraDistance = Utils.clamp(this.cameraDistance, 3, 20);
    }
    
    // Damage and health system
    takeDamage(amount) {
        this.health = Math.max(0, this.health - amount);
        if (this.health <= 0) {
            this.die();
        }
    }
    
    heal(amount) {
        this.health = Math.min(100, this.health + amount);
    }
    
    die() {
        console.log('Player died!');
        // Respawn logic could be implemented here
        this.respawn();
    }
    
    respawn() {
        // Reset player to starting position
        this.position.set(0, this.planet.radius + 2, 0);
        this.velocity.set(0, 0, 0);
        this.health = 100;
        this.energy = 100;
    }
    
    // Save/Load system
    getSaveData() {
        return {
            position: {
                x: this.position.x,
                y: this.position.y,
                z: this.position.z
            },
            velocity: {
                x: this.velocity.x,
                y: this.velocity.y,
                z: this.velocity.z
            },
            cameraAngle: {
                horizontal: this.cameraAngle.horizontal,
                vertical: this.cameraAngle.vertical
            },
            health: this.health,
            energy: this.energy,
            cameraDistance: this.cameraDistance
        };
    }
    
    loadSaveData(data) {
        if (data.position) {
            this.position.set(data.position.x, data.position.y, data.position.z);
        }
        
        if (data.velocity) {
            this.velocity.set(data.velocity.x, data.velocity.y, data.velocity.z);
        }
        
        if (data.cameraAngle) {
            this.cameraAngle.horizontal = data.cameraAngle.horizontal;
            this.cameraAngle.vertical = data.cameraAngle.vertical;
        }
        
        this.health = data.health || 100;
        this.energy = data.energy || 100;
        this.cameraDistance = data.cameraDistance || 8;
        
        // Update physics body
        this.body.position.copy(this.position);
        this.body.velocity.copy(this.velocity);
    }
    
    // Cleanup
    destroy() {
        if (this.body && this.world) {
            this.world.remove(this.body);
        }
        
        if (this.joystick) {
            this.joystick.destroy();
        }
    }
}

// Export for use in other modules
window.Player = Player;

