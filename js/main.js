// Main game initialization and startup

// Global game instance
let game = null;

// Initialize the game when the page loads
document.addEventListener('DOMContentLoaded', () => {
    console.log('Pocket Planet - Starting initialization...');
    
    // Check for WebGL support
    if (!checkWebGLSupport()) {
        showError('WebGL is not supported in your browser. Please use a modern browser to play Pocket Planet.');
        return;
    }
    
    // Check for required APIs
    if (!checkRequiredAPIs()) {
        showError('Your browser does not support all required features. Please use a modern browser to play Pocket Planet.');
        return;
    }
    
    // Initialize the game
    try {
        game = new Game();
        
        // Setup global error handling
        setupErrorHandling();
        
        // Setup performance monitoring
        setupPerformanceMonitoring();
        
        console.log('Pocket Planet - Initialization complete!');
        
    } catch (error) {
        console.error('Failed to initialize Pocket Planet:', error);
        showError('Failed to start the game. Please refresh the page and try again.');
    }
});

// Check WebGL support
function checkWebGLSupport() {
    try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        return !!gl;
    } catch (e) {
        return false;
    }
}

// Check for required browser APIs
function checkRequiredAPIs() {
    const requiredAPIs = [
        'requestAnimationFrame',
        'localStorage',
        'JSON',
        'addEventListener'
    ];
    
    for (const api of requiredAPIs) {
        if (typeof window[api] === 'undefined') {
            console.warn('Missing required API:', api);
            return false;
        }
    }
    
    return true;
}

// Setup global error handling
function setupErrorHandling() {
    window.addEventListener('error', (event) => {
        console.error('Global error:', event.error);
        
        // Don't crash the game for minor errors
        if (game && game.isRunning) {
            game.ui?.showMessage('An error occurred, but the game is still running.');
        }
    });
    
    window.addEventListener('unhandledrejection', (event) => {
        console.error('Unhandled promise rejection:', event.reason);
        
        // Prevent the default behavior (logging to console)
        event.preventDefault();
        
        if (game && game.isRunning) {
            game.ui?.showMessage('A background error occurred.');
        }
    });
}

// Setup performance monitoring
function setupPerformanceMonitoring() {
    let frameCount = 0;
    let lastTime = performance.now();
    let fpsDisplay = null;
    
    // Create FPS display (for development)
    if (window.location.search.includes('debug=true')) {
        fpsDisplay = document.createElement('div');
        fpsDisplay.style.cssText = `
            position: fixed;
            top: 10px;
            right: 10px;
            background: rgba(0, 0, 0, 0.7);
            color: white;
            padding: 5px 10px;
            border-radius: 3px;
            font-family: monospace;
            font-size: 12px;
            z-index: 10000;
            pointer-events: none;
        `;
        document.body.appendChild(fpsDisplay);
    }
    
    function updatePerformanceStats() {
        frameCount++;
        const currentTime = performance.now();
        
        if (currentTime - lastTime >= 1000) {
            const fps = Math.round((frameCount * 1000) / (currentTime - lastTime));
            
            if (fpsDisplay) {
                fpsDisplay.textContent = `FPS: ${fps}`;
            }
            
            // Log performance warnings
            if (fps < 30) {
                console.warn('Low FPS detected:', fps);
            }
            
            frameCount = 0;
            lastTime = currentTime;
        }
        
        requestAnimationFrame(updatePerformanceStats);
    }
    
    updatePerformanceStats();
}

// Show error message to user
function showError(message) {
    const loadingScreen = document.getElementById('loading-screen');
    
    if (loadingScreen) {
        loadingScreen.innerHTML = `
            <h1>⚠️ Error</h1>
            <p style="max-width: 600px; text-align: center; line-height: 1.5;">
                ${message}
            </p>
            <button onclick="location.reload()" style="
                margin-top: 20px;
                padding: 10px 20px;
                background: #4CAF50;
                color: white;
                border: none;
                border-radius: 5px;
                cursor: pointer;
                font-size: 16px;
            ">
                Reload Game
            </button>
        `;
        loadingScreen.style.display = 'flex';
    } else {
        alert(message);
    }
}

// Cleanup when page unloads
window.addEventListener('beforeunload', () => {
    if (game) {
        console.log('Cleaning up game...');
        
        // Auto-save before leaving
        try {
            game.saveGame();
        } catch (error) {
            console.error('Failed to auto-save:', error);
        }
        
        // Cleanup game resources
        try {
            game.destroy();
        } catch (error) {
            console.error('Failed to cleanup game:', error);
        }
    }
});

// Handle visibility change (tab switching)
document.addEventListener('visibilitychange', () => {
    if (game) {
        if (document.hidden) {
            // Tab is hidden, pause the game
            if (!game.isPaused) {
                game.togglePause();
            }
        } else {
            // Tab is visible again, resume if it was auto-paused
            // (Let user manually resume to avoid unexpected behavior)
        }
    }
});

// Handle window focus/blur
window.addEventListener('blur', () => {
    if (game && !game.isPaused) {
        // Auto-pause when window loses focus
        game.togglePause();
    }
});

window.addEventListener('focus', () => {
    // Don't auto-resume, let user decide
});

// Mobile-specific initialization
if (Utils.isMobile()) {
    // Prevent zoom on double tap
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (event) => {
        const now = (new Date()).getTime();
        if (now - lastTouchEnd <= 300) {
            event.preventDefault();
        }
        lastTouchEnd = now;
    }, false);
    
    // Prevent pull-to-refresh
    document.addEventListener('touchstart', (event) => {
        if (event.touches.length > 1) {
            event.preventDefault();
        }
    }, { passive: false });
    
    document.addEventListener('touchmove', (event) => {
        event.preventDefault();
    }, { passive: false });
    
    // Lock orientation to landscape on mobile (optional)
    if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {
            // Orientation lock failed, continue anyway
        });
    }
}

// Development helpers (only available in debug mode)
if (window.location.search.includes('debug=true')) {
    window.gameDebug = {
        getGame: () => game,
        addItem: (id, quantity) => {
            if (game && game.inventory) {
                game.inventory.addItem(id, quantity);
                game.ui.updateUI();
                console.log(`Added ${quantity}x ${id} to inventory`);
            }
        },
        clearInventory: () => {
            if (game && game.inventory) {
                game.inventory.clear();
                game.ui.updateUI();
                console.log('Inventory cleared');
            }
        },
        teleport: (x, y, z) => {
            if (game && game.player) {
                game.player.position.set(x, y, z);
                console.log(`Teleported to ${x}, ${y}, ${z}`);
            }
        },
        setTime: (time) => {
            if (game) {
                game.gameTime = time;
                console.log(`Game time set to ${time}`);
            }
        },
        toggleWireframe: () => {
            if (game && game.planet) {
                const material = game.planet.mesh.material;
                material.wireframe = !material.wireframe;
                console.log('Wireframe toggled');
            }
        }
    };
    
    console.log('Debug mode enabled. Use window.gameDebug for debugging commands.');
}

// Export for global access
window.PocketPlanet = {
    version: '1.0.0',
    game: () => game,
    restart: () => {
        if (game) {
            game.destroy();
        }
        location.reload();
    }
};

console.log('Pocket Planet v1.0.0 - Main script loaded');

