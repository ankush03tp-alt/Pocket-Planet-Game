// Inventory management system

class Inventory {
    constructor(size = 20) {
        this.size = size;
        this.hotbarSize = 6;
        this.items = new Array(size).fill(null);
        this.selectedSlot = 0;
        
        // Item definitions
        this.itemTypes = {
            dirt: {
                id: 'dirt',
                name: 'Dirt',
                description: 'Basic earth material',
                stackSize: 64,
                icon: '🟫',
                color: '#8B4513'
            },
            stone: {
                id: 'stone',
                name: 'Stone',
                description: 'Hard rock material',
                stackSize: 64,
                icon: '🪨',
                color: '#696969'
            },
            wood: {
                id: 'wood',
                name: 'Wood',
                description: 'Organic building material',
                stackSize: 64,
                icon: '🪵',
                color: '#DEB887'
            },
            sand: {
                id: 'sand',
                name: 'Sand',
                description: 'Fine granular material',
                stackSize: 64,
                icon: '🏖️',
                color: '#F4A460'
            },
            grass: {
                id: 'grass',
                name: 'Grass Block',
                description: 'Living earth block',
                stackSize: 64,
                icon: '🌱',
                color: '#228B22'
            },
            water: {
                id: 'water',
                name: 'Water Bucket',
                description: 'Liquid water container',
                stackSize: 1,
                icon: '🪣',
                color: '#4169E1'
            },
            // Tools
            pickaxe: {
                id: 'pickaxe',
                name: 'Pickaxe',
                description: 'Tool for mining stone',
                stackSize: 1,
                icon: '⛏️',
                color: '#8B4513',
                durability: 100,
                tool: true
            },
            axe: {
                id: 'axe',
                name: 'Axe',
                description: 'Tool for cutting wood',
                stackSize: 1,
                icon: '🪓',
                color: '#8B4513',
                durability: 100,
                tool: true
            },
            shovel: {
                id: 'shovel',
                name: 'Shovel',
                description: 'Tool for digging dirt',
                stackSize: 1,
                icon: '🪣',
                color: '#8B4513',
                durability: 100,
                tool: true
            },
            // Crafted items
            planks: {
                id: 'planks',
                name: 'Wood Planks',
                description: 'Processed wood material',
                stackSize: 64,
                icon: '📦',
                color: '#DEB887'
            },
            stick: {
                id: 'stick',
                name: 'Stick',
                description: 'Basic crafting component',
                stackSize: 64,
                icon: '🦴',
                color: '#DEB887'
            }
        };
        
        this.init();
    }
    
    init() {
        // Give player some starting items
        this.addItem('dirt', 10);
        this.addItem('wood', 5);
        this.addItem('stone', 3);
        this.addItem('pickaxe', 1);
    }
    
    addItem(itemId, quantity = 1) {
        const itemType = this.itemTypes[itemId];
        if (!itemType) {
            console.warn('Unknown item type:', itemId);
            return false;
        }
        
        let remainingQuantity = quantity;
        
        // Try to stack with existing items first
        for (let i = 0; i < this.size && remainingQuantity > 0; i++) {
            const slot = this.items[i];
            
            if (slot && slot.id === itemId) {
                const canAdd = Math.min(remainingQuantity, itemType.stackSize - slot.quantity);
                slot.quantity += canAdd;
                remainingQuantity -= canAdd;
            }
        }
        
        // Add to empty slots if there's still quantity remaining
        for (let i = 0; i < this.size && remainingQuantity > 0; i++) {
            if (!this.items[i]) {
                const addQuantity = Math.min(remainingQuantity, itemType.stackSize);
                this.items[i] = {
                    id: itemId,
                    quantity: addQuantity,
                    durability: itemType.durability || null
                };
                remainingQuantity -= addQuantity;
            }
        }
        
        return remainingQuantity === 0;
    }
    
    removeItem(itemId, quantity = 1) {
        let remainingQuantity = quantity;
        
        // Remove from slots, starting from the end
        for (let i = this.size - 1; i >= 0 && remainingQuantity > 0; i--) {
            const slot = this.items[i];
            
            if (slot && slot.id === itemId) {
                const removeQuantity = Math.min(remainingQuantity, slot.quantity);
                slot.quantity -= removeQuantity;
                remainingQuantity -= removeQuantity;
                
                if (slot.quantity <= 0) {
                    this.items[i] = null;
                }
            }
        }
        
        return quantity - remainingQuantity; // Return actual removed quantity
    }
    
    hasItem(itemId, quantity = 1) {
        let totalQuantity = 0;
        
        for (let i = 0; i < this.size; i++) {
            const slot = this.items[i];
            if (slot && slot.id === itemId) {
                totalQuantity += slot.quantity;
            }
        }
        
        return totalQuantity >= quantity;
    }
    
    getItemCount(itemId) {
        let totalQuantity = 0;
        
        for (let i = 0; i < this.size; i++) {
            const slot = this.items[i];
            if (slot && slot.id === itemId) {
                totalQuantity += slot.quantity;
            }
        }
        
        return totalQuantity;
    }
    
    getSlot(index) {
        if (index >= 0 && index < this.size) {
            return this.items[index];
        }
        return null;
    }
    
    setSlot(index, item) {
        if (index >= 0 && index < this.size) {
            this.items[index] = item;
            return true;
        }
        return false;
    }
    
    swapSlots(index1, index2) {
        if (index1 >= 0 && index1 < this.size && index2 >= 0 && index2 < this.size) {
            const temp = this.items[index1];
            this.items[index1] = this.items[index2];
            this.items[index2] = temp;
            return true;
        }
        return false;
    }
    
    getSelectedItem() {
        return this.getSlot(this.selectedSlot);
    }
    
    setSelectedSlot(index) {
        if (index >= 0 && index < this.hotbarSize) {
            this.selectedSlot = index;
            return true;
        }
        return false;
    }
    
    getHotbarItems() {
        return this.items.slice(0, this.hotbarSize);
    }
    
    getInventoryItems() {
        return this.items.slice(this.hotbarSize);
    }
    
    getAllItems() {
        return [...this.items];
    }
    
    getItemType(itemId) {
        return this.itemTypes[itemId] || null;
    }
    
    // Tool durability management
    damageTool(slotIndex, damage = 1) {
        const slot = this.getSlot(slotIndex);
        
        if (slot && slot.durability !== null) {
            slot.durability -= damage;
            
            if (slot.durability <= 0) {
                // Tool is broken
                this.setSlot(slotIndex, null);
                return true; // Tool was destroyed
            }
        }
        
        return false; // Tool still usable
    }
    
    // Utility methods
    getFirstEmptySlot() {
        for (let i = 0; i < this.size; i++) {
            if (!this.items[i]) {
                return i;
            }
        }
        return -1;
    }
    
    getFirstSlotWithItem(itemId) {
        for (let i = 0; i < this.size; i++) {
            const slot = this.items[i];
            if (slot && slot.id === itemId) {
                return i;
            }
        }
        return -1;
    }
    
    isEmpty() {
        return this.items.every(slot => slot === null);
    }
    
    isFull() {
        return this.items.every(slot => slot !== null);
    }
    
    clear() {
        this.items.fill(null);
    }
    
    // Sorting
    sort() {
        // Sort items by type, then by quantity
        const nonNullItems = this.items.filter(item => item !== null);
        nonNullItems.sort((a, b) => {
            if (a.id !== b.id) {
                return a.id.localeCompare(b.id);
            }
            return b.quantity - a.quantity;
        });
        
        this.items.fill(null);
        nonNullItems.forEach((item, index) => {
            if (index < this.size) {
                this.items[index] = item;
            }
        });
    }
    
    // Stack management
    stackItems() {
        const itemStacks = new Map();
        
        // Collect all items by type
        this.items.forEach(slot => {
            if (slot) {
                const existing = itemStacks.get(slot.id) || [];
                existing.push(slot);
                itemStacks.set(slot.id, existing);
            }
        });
        
        // Clear inventory
        this.items.fill(null);
        
        let slotIndex = 0;
        
        // Restack items
        itemStacks.forEach((slots, itemId) => {
            const itemType = this.itemTypes[itemId];
            if (!itemType) return;
            
            let totalQuantity = slots.reduce((sum, slot) => sum + slot.quantity, 0);
            
            while (totalQuantity > 0 && slotIndex < this.size) {
                const stackSize = Math.min(totalQuantity, itemType.stackSize);
                this.items[slotIndex] = {
                    id: itemId,
                    quantity: stackSize,
                    durability: slots[0].durability || null
                };
                totalQuantity -= stackSize;
                slotIndex++;
            }
        });
    }
    
    // Save/Load system
    getSaveData() {
        return {
            items: this.items.map(slot => slot ? {
                id: slot.id,
                quantity: slot.quantity,
                durability: slot.durability
            } : null),
            selectedSlot: this.selectedSlot
        };
    }
    
    loadSaveData(data) {
        if (data.items) {
            this.items = data.items.map(slot => slot ? {
                id: slot.id,
                quantity: slot.quantity,
                durability: slot.durability
            } : null);
        }
        
        if (data.selectedSlot !== undefined) {
            this.selectedSlot = data.selectedSlot;
        }
    }
    
    // Debug methods
    printInventory() {
        console.log('Inventory contents:');
        this.items.forEach((slot, index) => {
            if (slot) {
                const itemType = this.itemTypes[slot.id];
                console.log(`${index}: ${itemType.name} x${slot.quantity}`);
            }
        });
    }
    
    getInventoryStats() {
        const stats = {
            totalSlots: this.size,
            usedSlots: this.items.filter(slot => slot !== null).length,
            emptySlots: this.items.filter(slot => slot === null).length,
            itemTypes: new Set(this.items.filter(slot => slot !== null).map(slot => slot.id)).size
        };
        
        stats.fillPercentage = (stats.usedSlots / stats.totalSlots) * 100;
        
        return stats;
    }
}

// Export for use in other modules
window.Inventory = Inventory;

