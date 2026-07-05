export function generateRomanName(minLength = 4, maxLength = 8) {
    const vowels = 'aeiou';
    const consonants = 'bcdfghjklmnpqrstvwxyz';
    
    // Determine a random length for the name within the given bounds
    const length = Math.floor(Math.random() * (maxLength - minLength + 1)) + minLength;
    
    let name = '';
    // Randomly decide if the name starts with a vowel (0) or consonant (1)
    let isConsonant = Math.random() < 0.5;

    for (let i = 0; i < length; i++) {
        if (isConsonant) {
            const randomIndex = Math.floor(Math.random() * consonants.length);
            name += consonants[randomIndex];
        } else {
            const randomIndex = Math.floor(Math.random() * vowels.length);
            name += vowels[randomIndex];
        }
        // Alternate for the next character
        isConsonant = !isConsonant;
    }

    // Capitalize the first letter and return
    return name.charAt(0).toUpperCase() + name.slice(1);
}

export function generateSecurePassword() {
    const length = 8;
    
    // Character pools
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const special = '!@#$%^&*()_+-=';
    
    // 1. Ensure at least one of each required type is included
    let passwordArray = [
        lower[Math.floor(Math.random() * lower.length)],
        upper[Math.floor(Math.random() * upper.length)],
        numbers[Math.floor(Math.random() * numbers.length)],
        special[Math.floor(Math.random() * special.length)]
    ];
    
    // 2. Combine all characters for the remaining slots
    const allChars = lower + upper + numbers + special;
    
    // 3. Fill the remaining 4 slots randomly
    for (let i = passwordArray.length; i < length; i++) {
        const randomIndex = Math.floor(Math.random() * allChars.length);
        passwordArray.push(allChars[randomIndex]);
    }
    
    // 4. Shuffle the array using the Durstenfeld shuffle algorithm
    // (This ensures the first 4 characters aren't always in the same category order)
    for (let i = passwordArray.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [passwordArray[i], passwordArray[j]] = [passwordArray[j], passwordArray[i]];
    }
    
    // 5. Convert array back to a string
    return passwordArray.join('');
}

