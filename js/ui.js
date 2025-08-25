// UI management system

class UI {
    constructor(game) {
        this.game = game;
        this.inventory = game.inventory;
        this.crafting = game.crafting;
        
        // UI state
        this.isInventoryOpen = false;
        this.isPauseMenuOpen = false;
        this.activeMenu = null;
        
        // UI elements
        this.hotbarSlots = [];
        this.inventorySlots = [];
        this.craftingSlots = [];
        
        // Message system
        this.messageQueue = [];
        this.currentMessage = null;
        this.messageTimeout = null;
        
        // Mobile detection
        this.isMobile = Utils.isMobile();
        
        this.init();
    }
    
    init() {
        this.setupHotbar();
        this.setupInventoryMenu();
        this.setupCraftingMenu();
        this.setupPauseMenu();
        this.setupEventListeners();
        this.setupMobileUI();
        this.updateHotbar();
    }
    
    setupHotbar() {
        const hotbar = document.getElementById('hotbar');
        this.hotbarSlots = [];
        
        // Clear existing slots
        hotbar.innerHTML = '';
        
        // Create hotbar slots
        for (let i = 0; i < this.inventory.hotbarSize; i++) {
            const slot = document.createElement('div');
            slot.className = 'hotbar-slot';
            slot.dataset.slot = i;
            
            if (i === this.inventory.selectedSlot) {
                slot.classList.add('selected');
            }
            
            // Add click handler
            slot.addEventListener('click', () => {
                this.selectHotbarSlot(i);
            });
            
            hotbar.appendChild(slot);
            this.hotbarSlots.push(slot);
        }
    }
    
    setupInventoryMenu() {
        const inventoryMenu = document.getElementById('inventory-menu');
        const inventoryGrid = document.getElementById('inventory-grid');
        
        // Clear existing slots
        inventoryGrid.innerHTML = '';
        this.inventorySlots = [];
        
        // Create inventory slots (excluding hotbar)
        const inventorySize = this.inventory.size - this.inventory.hotbarSize;
        for (let i = 0; i < inventorySize; i++) {
            const slot = document.createElement('div');
            slot.className = 'inventory-slot';
            slot.dataset.slot = i + this.inventory.hotbarSize;
            
            // Add drag and drop handlers
            this.setupSlotDragDrop(slot);
            
            inventoryGrid.appendChild(slot);
            this.inventorySlots.push(slot);
        }
        
        // Setup close button
        const closeBtn = document.getElementById('close-inventory');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                this.closeInventory();
            });
        }
    }
    
    setupCraftingMenu() {
        const craftingRecipes = document.getElementById('crafting-recipes');
        
        if (craftingRecipes) {
            this.updateCraftingRecipes();
        }
    }
    
    setupPauseMenu() {
        const resumeBtn = document.getElementById('resume-btn');
        const saveBtn = document.getElementById('save-btn');
        const loadBtn = document.getElementById('load-btn');
        const settingsBtn = document.getElementById('settings-btn');
        
        if (resumeBtn) {
            resumeBtn.addEventListener('click', () => {
                this.closePauseMenu();
            });
        }
        
        if (saveBtn) {
            saveBtn.addEventListener('click', () => {
                this.game.saveGame();
                this.showMessage('Game saved!');
            });
        }
        
        if (loadBtn) {
            loadBtn.addEventListener('click', () => {
                this.game.loadGame();
                this.showMessage('Game loaded!');
                this.updateUI();
            });
        }
        
        if (settingsBtn) {
            settingsBtn.addEventListener('click', () => {
                this.showMessage('Settings not implemented yet');
            });
        }
    }
    
    setupEventListeners() {
        // Keyboard shortcuts
        document.addEventListener('keydown', (event) => {
            this.handleKeyDown(event);
        });
        
        // Number keys for hotbar selection
        for (let i = 1; i <= this.inventory.hotbarSize; i++) {
            document.addEventListener('keydown', (event) => {
                if (event.code === `Digit${i}`) {
                    this.selectHotbarSlot(i - 1);
                    event.preventDefault();
                }
            });
        }
        
        // Mouse wheel for hotbar scrolling
        document.addEventListener('wheel', (event) => {
            if (!this.isInventoryOpen && !this.isPauseMenuOpen) {
                const direction = event.deltaY > 0 ? 1 : -1;
                const newSlot = (this.inventory.selectedSlot + direction + this.inventory.hotbarSize) % this.inventory.hotbarSize;
                this.selectHotbarSlot(newSlot);
                event.preventDefault();
            }
        });
    }
    
    setupMobileUI() {
        if (this.isMobile) {
            // Show mobile controls
            const mobileControls = document.getElementById('mobile-controls');
            if (mobileControls) {
                mobileControls.style.display = 'block';
            }
            
            // Hide desktop controls
            const desktopControls = document.querySelectorAll('.desktop-only');
            desktopControls.forEach(element => {
                element.style.display = 'none';
            });
        }
    }
    
    setupSlotDragDrop(slot) {
        slot.draggable = true;
        
        slot.addEventListener('dragstart', (event) => {
            const slotIndex = parseInt(slot.dataset.slot);
            event.dataTransfer.setData('text/plain', slotIndex.toString());
            slot.classList.add('dragging');
        });
        
        slot.addEventListener('dragend', () => {
            slot.classList.remove('dragging');
        });
        
        slot.addEventListener('dragover', (event) => {
            event.preventDefault();
            slot.classList.add('drag-over');
        });
        
        slot.addEventListener('dragleave', () => {
            slot.classList.remove('drag-over');
        });
        
        slot.addEventListener('drop', (event) => {
            event.preventDefault();
            slot.classList.remove('drag-over');
            
            const fromSlot = parseInt(event.dataTransfer.getData('text/plain'));
            const toSlot = parseInt(slot.dataset.slot);
            
            if (fromSlot !== toSlot) {
                this.inventory.swapSlots(fromSlot, toSlot);
                this.updateUI();
            }
        });
    }
    
    handleKeyDown(event) {
        switch (event.code) {
            case 'Tab':
                event.preventDefault();
                this.toggleInventory();
                break;
            case 'Escape':
                if (this.isInventoryOpen) {
                    this.closeInventory();
                } else if (this.isPauseMenuOpen) {
                    this.closePauseMenu();
                } else {
                    this.openPauseMenu();
                }
                break;
        }
    }
    
    selectHotbarSlot(index) {
        if (index >= 0 && index < this.inventory.hotbarSize) {
            // Remove selection from current slot
            if (this.hotbarSlots[this.inventory.selectedSlot]) {
                this.hotbarSlots[this.inventory.selectedSlot].classList.remove('selected');
            }
            
            // Set new selection
            this.inventory.setSelectedSlot(index);
            
            // Add selection to new slot
            if (this.hotbarSlots[index]) {
                this.hotbarSlots[index].classList.add('selected');
            }
            
            // Update block system selected type
            const selectedItem = this.inventory.getSelectedItem();
            if (selectedItem && this.game.blocks) {
                // Map item types to block types
                const itemToBlockMap = {
                    'dirt': 'DIRT',
                    'stone': 'STONE',
                    'wood': 'WOOD',
                    'sand': 'SAND',
                    'grass': 'GRASS',
                    'planks': 'WOOD'
                };
                
                const blockType = itemToBlockMap[selectedItem.id];
                if (blockType) {
                    this.game.blocks.setSelectedBlockType(blockType);
                }
            }
        }
    }
    
    toggleInventory() {
        if (this.isInventoryOpen) {
            this.closeInventory();
        } else {
            this.openInventory();
        }
    }
    
    openInventory() {
        const inventoryMenu = document.getElementById('inventory-menu');
        if (inventoryMenu) {
            inventoryMenu.classList.remove('hidden');
            inventoryMenu.classList.add('fade-in');
            this.isInventoryOpen = true;
            this.activeMenu = 'inventory';
            this.updateInventoryDisplay();
            this.updateCraftingRecipes();
        }
    }
    
    closeInventory() {
        const inventoryMenu = document.getElementById('inventory-menu');
        if (inventoryMenu) {
            inventoryMenu.classList.add('hidden');
            inventoryMenu.classList.remove('fade-in');
            this.isInventoryOpen = false;
            this.activeMenu = null;
        }
    }
    
    openPauseMenu() {
        const pauseMenu = document.getElementById('pause-menu');
        if (pauseMenu) {
            pauseMenu.classList.remove('hidden');
            pauseMenu.classList.add('fade-in');
            this.isPauseMenuOpen = true;
            this.activeMenu = 'pause';
            this.game.togglePause();
        }
    }
    
    closePauseMenu() {
        const pauseMenu = document.getElementById('pause-menu');
        if (pauseMenu) {
            pauseMenu.classList.add('hidden');
            pauseMenu.classList.remove('fade-in');
            this.isPauseMenuOpen = false;
            this.activeMenu = null;
            this.game.togglePause();
        }
    }
    
    togglePauseMenu() {
        if (this.isPauseMenuOpen) {
            this.closePauseMenu();
        } else {
            this.openPauseMenu();
        }
    }
    
    updateHotbar() {
        const hotbarItems = this.inventory.getHotbarItems();
        
        hotbarItems.forEach((item, index) => {
            const slot = this.hotbarSlots[index];
            if (slot) {
                this.updateSlotDisplay(slot, item);
            }
        });
    }
    
    updateInventoryDisplay() {
        const inventoryItems = this.inventory.getInventoryItems();
        
        inventoryItems.forEach((item, index) => {
            const slot = this.inventorySlots[index];
            if (slot) {
                this.updateSlotDisplay(slot, item);
            }
        });
    }
    
    updateSlotDisplay(slot, item) {
        // Clear slot
        slot.innerHTML = '';
        
        if (item) {
            const itemType = this.inventory.getItemType(item.id);
            
            if (itemType) {
                // Create item icon
                const icon = document.createElement('div');
                icon.className = 'item-icon';
                icon.textContent = itemType.icon;
                icon.style.fontSize = '20px';
                slot.appendChild(icon);
                
                // Create item count
                if (item.quantity > 1) {
                    const count = document.createElement('div');
                    count.className = 'item-count';
                    count.textContent = item.quantity;
                    slot.appendChild(count);
                }
                
                // Add tooltip
                slot.title = `${itemType.name}${item.quantity > 1 ? ` (${item.quantity})` : ''}`;
                
                // Add durability indicator for tools
                if (item.durability !== null) {
                    const durabilityPercent = (item.durability / itemType.durability) * 100;
                    const durabilityBar = document.createElement('div');
                    durabilityBar.className = 'durability-bar';
                    durabilityBar.style.cssText = `
                        position: absolute;
                        bottom: 2px;
                        left: 2px;
                        right: 2px;
                        height: 3px;
                        background: rgba(255, 0, 0, 0.7);
                        border-radius: 1px;
                    `;
                    
                    const durabilityFill = document.createElement('div');
                    durabilityFill.style.cssText = `
                        width: ${durabilityPercent}%;
                        height: 100%;
                        background: rgba(0, 255, 0, 0.7);
                        border-radius: 1px;
                        transition: width 0.3s;
                    `;
                    
                    durabilityBar.appendChild(durabilityFill);
                    slot.appendChild(durabilityBar);
                }
            }
        }
    }
    
    updateCraftingRecipes() {
        const craftingRecipes = document.getElementById('crafting-recipes');
        if (!craftingRecipes) return;
        
        craftingRecipes.innerHTML = '';
        
        const availableRecipes = this.crafting.getAvailableRecipes();
        
        availableRecipes.forEach(recipeInfo => {
            const recipeElement = document.createElement('div');
            recipeElement.className = 'recipe-item';
            
            if (recipeInfo.canCraft) {
                recipeElement.classList.add('available');
            }
            
            const recipe = recipeInfo.recipe;
            const resultInfo = this.crafting.getResultInfo(recipe.id);
            
            recipeElement.innerHTML = `
                <div class="recipe-icon">${resultInfo.icon}</div>
                <div class="recipe-name">${recipe.name}</div>
                <div class="recipe-result">${resultInfo.quantity}x</div>
            `;
            
            recipeElement.title = recipe.description;
            
            recipeElement.addEventListener('click', () => {
                if (recipeInfo.canCraft) {
                    this.craftItem(recipe.id);
                } else {
                    this.showRecipeRequirements(recipe.id);
                }
            });
            
            craftingRecipes.appendChild(recipeElement);
        });
    }
    
    craftItem(recipeId) {
        const success = this.crafting.craft(recipeId);
        
        if (success) {
            const recipe = this.crafting.getRecipe(recipeId);
            const resultInfo = this.crafting.getResultInfo(recipeId);
            this.showMessage(`Crafted ${resultInfo.quantity}x ${resultInfo.name}!`);
            this.updateUI();
        } else {
            this.showMessage('Cannot craft this item');
        }
    }
    
    showRecipeRequirements(recipeId) {
        const missing = this.crafting.getMissingIngredients(recipeId);
        
        if (missing.length > 0) {
            const missingText = missing.map(item => {
                const itemType = this.inventory.getItemType(item.id);
                return `${item.missing}x ${itemType ? itemType.name : item.id}`;
            }).join(', ');
            
            this.showMessage(`Missing: ${missingText}`);
        }
    }
    
    showMessage(text, duration = 3000) {
        // Clear existing message
        if (this.messageTimeout) {
            clearTimeout(this.messageTimeout);
        }
        
        // Create or update message element
        let messageElement = document.getElementById('game-message');
        
        if (!messageElement) {
            messageElement = document.createElement('div');
            messageElement.id = 'game-message';
            messageElement.style.cssText = `
                position: fixed;
                top: 50px;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(0, 0, 0, 0.8);
                color: white;
                padding: 10px 20px;
                border-radius: 5px;
                z-index: 1000;
                font-size: 16px;
                pointer-events: none;
                transition: opacity 0.3s;
            `;
            document.body.appendChild(messageElement);
        }
        
        messageElement.textContent = text;
        messageElement.style.opacity = '1';
        
        // Auto-hide message
        this.messageTimeout = setTimeout(() => {
            messageElement.style.opacity = '0';
            setTimeout(() => {
                if (messageElement.parentNode) {
                    messageElement.parentNode.removeChild(messageElement);
                }
            }, 300);
        }, duration);
    }
    
    updateUI() {
        this.updateHotbar();
        
        if (this.isInventoryOpen) {
            this.updateInventoryDisplay();
            this.updateCraftingRecipes();
        }
    }
    
    update(deltaTime) {
        // Update crafting progress
        this.crafting.processCraftingQueue(deltaTime);
        
        // Update any UI animations
        this.updateUIAnimations(deltaTime);
    }
    
    updateUIAnimations(deltaTime) {
        // Add any UI animations here (pulsing effects, etc.)
    }
    
    // Utility methods
    isMenuOpen() {
        return this.activeMenu !== null;
    }
    
    getActiveMenu() {
        return this.activeMenu;
    }
    
    // Mobile-specific methods
    showMobileInventory() {
        if (this.isMobile) {
            this.openInventory();
        }
    }
    
    hideMobileInventory() {
        if (this.isMobile) {
            this.closeInventory();
        }
    }
}

// Export for use in other modules
window.UI = UI;

