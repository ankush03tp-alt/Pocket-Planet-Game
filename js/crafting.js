// Crafting system for creating items

class Crafting {
    constructor(inventory) {
        this.inventory = inventory;
        
        // Crafting recipes
        this.recipes = {
            planks: {
                id: 'planks',
                name: 'Wood Planks',
                description: 'Convert wood into planks',
                ingredients: [
                    { id: 'wood', quantity: 1 }
                ],
                result: { id: 'planks', quantity: 4 },
                category: 'building'
            },
            stick: {
                id: 'stick',
                name: 'Stick',
                description: 'Basic crafting component',
                ingredients: [
                    { id: 'planks', quantity: 2 }
                ],
                result: { id: 'stick', quantity: 4 },
                category: 'components'
            },
            pickaxe: {
                id: 'pickaxe',
                name: 'Wooden Pickaxe',
                description: 'Tool for mining stone',
                ingredients: [
                    { id: 'planks', quantity: 3 },
                    { id: 'stick', quantity: 2 }
                ],
                result: { id: 'pickaxe', quantity: 1 },
                category: 'tools'
            },
            axe: {
                id: 'axe',
                name: 'Wooden Axe',
                description: 'Tool for cutting wood',
                ingredients: [
                    { id: 'planks', quantity: 3 },
                    { id: 'stick', quantity: 2 }
                ],
                result: { id: 'axe', quantity: 1 },
                category: 'tools'
            },
            shovel: {
                id: 'shovel',
                name: 'Wooden Shovel',
                description: 'Tool for digging dirt',
                ingredients: [
                    { id: 'planks', quantity: 1 },
                    { id: 'stick', quantity: 2 }
                ],
                result: { id: 'shovel', quantity: 1 },
                category: 'tools'
            },
            // Stone tools (better durability)
            stone_pickaxe: {
                id: 'stone_pickaxe',
                name: 'Stone Pickaxe',
                description: 'Durable mining tool',
                ingredients: [
                    { id: 'stone', quantity: 3 },
                    { id: 'stick', quantity: 2 }
                ],
                result: { id: 'pickaxe', quantity: 1 }, // Same item but better durability
                category: 'tools',
                resultModifier: { durability: 200 }
            },
            stone_axe: {
                id: 'stone_axe',
                name: 'Stone Axe',
                description: 'Durable wood cutting tool',
                ingredients: [
                    { id: 'stone', quantity: 3 },
                    { id: 'stick', quantity: 2 }
                ],
                result: { id: 'axe', quantity: 1 },
                category: 'tools',
                resultModifier: { durability: 200 }
            },
            // Building blocks
            stone_bricks: {
                id: 'stone_bricks',
                name: 'Stone Bricks',
                description: 'Refined stone blocks',
                ingredients: [
                    { id: 'stone', quantity: 4 }
                ],
                result: { id: 'stone_bricks', quantity: 4 },
                category: 'building'
            }
        };
        
        // Recipe categories for UI organization
        this.categories = {
            building: { name: 'Building', icon: '🏗️' },
            tools: { name: 'Tools', icon: '🔨' },
            components: { name: 'Components', icon: '⚙️' },
            food: { name: 'Food', icon: '🍎' },
            decoration: { name: 'Decoration', icon: '🎨' }
        };
        
        // Crafting queue for batch crafting
        this.craftingQueue = [];
        this.isCrafting = false;
        this.craftingTime = 0;
        this.currentCraft = null;
    }
    
    canCraft(recipeId) {
        const recipe = this.recipes[recipeId];
        if (!recipe) return false;
        
        // Check if player has all required ingredients
        for (const ingredient of recipe.ingredients) {
            if (!this.inventory.hasItem(ingredient.id, ingredient.quantity)) {
                return false;
            }
        }
        
        // Check if there's space for the result
        const resultItem = recipe.result;
        const emptySlots = this.inventory.getFirstEmptySlot();
        const existingCount = this.inventory.getItemCount(resultItem.id);
        const itemType = this.inventory.getItemType(resultItem.id);
        
        if (emptySlots === -1 && itemType) {
            // No empty slots, check if we can stack
            const maxStack = itemType.stackSize;
            const canStack = existingCount + resultItem.quantity <= maxStack;
            if (!canStack) return false;
        }
        
        return true;
    }
    
    craft(recipeId, quantity = 1) {
        const recipe = this.recipes[recipeId];
        if (!recipe) {
            console.warn('Unknown recipe:', recipeId);
            return false;
        }
        
        let successfulCrafts = 0;
        
        for (let i = 0; i < quantity; i++) {
            if (!this.canCraft(recipeId)) {
                break;
            }
            
            // Remove ingredients
            let canRemoveAll = true;
            for (const ingredient of recipe.ingredients) {
                if (!this.inventory.hasItem(ingredient.id, ingredient.quantity)) {
                    canRemoveAll = false;
                    break;
                }
            }
            
            if (!canRemoveAll) break;
            
            // Remove ingredients from inventory
            for (const ingredient of recipe.ingredients) {
                this.inventory.removeItem(ingredient.id, ingredient.quantity);
            }
            
            // Add result to inventory
            const result = recipe.result;
            const success = this.inventory.addItem(result.id, result.quantity);
            
            if (success) {
                successfulCrafts++;
                
                // Apply result modifiers if any
                if (recipe.resultModifier) {
                    const slotIndex = this.inventory.getFirstSlotWithItem(result.id);
                    const slot = this.inventory.getSlot(slotIndex);
                    if (slot && recipe.resultModifier.durability) {
                        slot.durability = recipe.resultModifier.durability;
                    }
                }
                
                console.log(`Crafted: ${result.quantity}x ${this.inventory.getItemType(result.id).name}`);
            } else {
                // Failed to add result, return ingredients
                for (const ingredient of recipe.ingredients) {
                    this.inventory.addItem(ingredient.id, ingredient.quantity);
                }
                break;
            }
        }
        
        return successfulCrafts > 0;
    }
    
    getAvailableRecipes() {
        const available = [];
        
        Object.keys(this.recipes).forEach(recipeId => {
            const recipe = this.recipes[recipeId];
            const canCraft = this.canCraft(recipeId);
            
            available.push({
                id: recipeId,
                recipe: recipe,
                canCraft: canCraft,
                missingIngredients: this.getMissingIngredients(recipeId)
            });
        });
        
        return available;
    }
    
    getMissingIngredients(recipeId) {
        const recipe = this.recipes[recipeId];
        if (!recipe) return [];
        
        const missing = [];
        
        for (const ingredient of recipe.ingredients) {
            const hasQuantity = this.inventory.getItemCount(ingredient.id);
            const needQuantity = ingredient.quantity;
            
            if (hasQuantity < needQuantity) {
                missing.push({
                    id: ingredient.id,
                    needed: needQuantity,
                    have: hasQuantity,
                    missing: needQuantity - hasQuantity
                });
            }
        }
        
        return missing;
    }
    
    getRecipesByCategory(category) {
        const recipes = [];
        
        Object.keys(this.recipes).forEach(recipeId => {
            const recipe = this.recipes[recipeId];
            if (recipe.category === category) {
                recipes.push({
                    id: recipeId,
                    recipe: recipe,
                    canCraft: this.canCraft(recipeId)
                });
            }
        });
        
        return recipes;
    }
    
    getAllCategories() {
        return Object.keys(this.categories).map(categoryId => ({
            id: categoryId,
            ...this.categories[categoryId]
        }));
    }
    
    // Batch crafting system
    addToCraftingQueue(recipeId, quantity = 1) {
        const recipe = this.recipes[recipeId];
        if (!recipe) return false;
        
        this.craftingQueue.push({
            recipeId: recipeId,
            quantity: quantity,
            recipe: recipe
        });
        
        return true;
    }
    
    processCraftingQueue(deltaTime) {
        if (this.craftingQueue.length === 0) {
            this.isCrafting = false;
            this.currentCraft = null;
            return;
        }
        
        if (!this.isCrafting) {
            // Start next craft
            this.currentCraft = this.craftingQueue.shift();
            this.isCrafting = true;
            this.craftingTime = 0;
        }
        
        if (this.currentCraft) {
            this.craftingTime += deltaTime;
            
            // Each craft takes 1 second
            if (this.craftingTime >= 1.0) {
                const success = this.craft(this.currentCraft.recipeId, 1);
                
                if (success) {
                    this.currentCraft.quantity--;
                    
                    if (this.currentCraft.quantity <= 0) {
                        // Finished this craft
                        this.isCrafting = false;
                        this.currentCraft = null;
                    }
                } else {
                    // Failed to craft, remove from queue
                    this.isCrafting = false;
                    this.currentCraft = null;
                }
                
                this.craftingTime = 0;
            }
        }
    }
    
    getCraftingProgress() {
        if (!this.isCrafting || !this.currentCraft) {
            return null;
        }
        
        return {
            recipe: this.currentCraft.recipe,
            progress: this.craftingTime / 1.0, // 1 second per craft
            remaining: this.currentCraft.quantity,
            queueLength: this.craftingQueue.length
        };
    }
    
    clearCraftingQueue() {
        this.craftingQueue = [];
        this.isCrafting = false;
        this.currentCraft = null;
        this.craftingTime = 0;
    }
    
    // Recipe discovery system
    discoverRecipe(recipeId) {
        // In a more complex system, recipes could be discovered through gameplay
        // For now, all recipes are available from the start
        return true;
    }
    
    // Quick craft - craft as many as possible
    quickCraft(recipeId) {
        const recipe = this.recipes[recipeId];
        if (!recipe) return 0;
        
        let crafted = 0;
        
        // Calculate maximum possible crafts
        let maxCrafts = Infinity;
        
        for (const ingredient of recipe.ingredients) {
            const available = this.inventory.getItemCount(ingredient.id);
            const needed = ingredient.quantity;
            const possible = Math.floor(available / needed);
            maxCrafts = Math.min(maxCrafts, possible);
        }
        
        // Craft as many as possible
        for (let i = 0; i < maxCrafts; i++) {
            if (this.craft(recipeId, 1)) {
                crafted++;
            } else {
                break;
            }
        }
        
        return crafted;
    }
    
    // Get recipe information
    getRecipe(recipeId) {
        return this.recipes[recipeId] || null;
    }
    
    getRecipeCount() {
        return Object.keys(this.recipes).length;
    }
    
    // Save/Load system
    getSaveData() {
        return {
            craftingQueue: this.craftingQueue,
            isCrafting: this.isCrafting,
            craftingTime: this.craftingTime,
            currentCraft: this.currentCraft
        };
    }
    
    loadSaveData(data) {
        this.craftingQueue = data.craftingQueue || [];
        this.isCrafting = data.isCrafting || false;
        this.craftingTime = data.craftingTime || 0;
        this.currentCraft = data.currentCraft || null;
    }
    
    // Utility methods
    getIngredientsList(recipeId) {
        const recipe = this.recipes[recipeId];
        if (!recipe) return [];
        
        return recipe.ingredients.map(ingredient => {
            const itemType = this.inventory.getItemType(ingredient.id);
            return {
                ...ingredient,
                name: itemType ? itemType.name : ingredient.id,
                icon: itemType ? itemType.icon : '❓'
            };
        });
    }
    
    getResultInfo(recipeId) {
        const recipe = this.recipes[recipeId];
        if (!recipe) return null;
        
        const itemType = this.inventory.getItemType(recipe.result.id);
        return {
            ...recipe.result,
            name: itemType ? itemType.name : recipe.result.id,
            icon: itemType ? itemType.icon : '❓'
        };
    }
}

// Export for use in other modules
window.Crafting = Crafting;

