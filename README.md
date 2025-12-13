# CryptGame - Cipher Encryption & Decryption Tool + Game

A modern web application for encrypting and decrypting text using various classical cipher algorithms. Built with React, Express.js, and Framer Motion. Now featuring **CipherQuest** - an interactive game mode to learn cryptography through gameplay!

## Features

### Utility Mode
- **Caesar Cipher**: Classic substitution cipher with customizable shift value
- **Polybius Cipher**: Grid-based substitution cipher system
- **Rail Fence Cipher**: Transposition cipher using zigzag pattern
- **Transposition Cipher**: Columnar transposition cipher with keyword
- **Monoalphabetic Cipher**: Substitution cipher with 26-letter permutation key
- **Vigenère Cipher**: Polyalphabetic cipher with repeating keyword
- **Playfair Cipher**: Digraphic substitution cipher using 5x5 matrix
- **Hill Cipher**: Matrix-based polygraphic cipher (2x2 or 3x3)
- **Row/Column Transposition**: Classic columnar transposition with keyword

### Game Mode: CipherQuest 🎮
- **15 Progressive Levels**: Start easy, master advanced ciphers
- **Scoring System**: Earn points based on performance, speed, and efficiency
- **Hints System**: Get help when stuck (with score penalty)
- **Progress Tracking**: Save your progress with localStorage
- **Beautiful Animations**: Engaging UI with Framer Motion
- **9 Different Ciphers**: Learn all cipher types through gameplay

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn

## Installation & Setup

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Start the backend server:
```bash
npm start
```

The backend server will run on `http://localhost:8000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm start
```

The frontend will run on `http://localhost:3000` and automatically open in your browser.

## Usage

### Starting the Application

1. **Start the backend server** (in one terminal):
   ```bash
   cd backend
   npm start
   ```

2. **Start the frontend** (in another terminal):
   ```bash
   cd frontend
   npm start
   ```

3. Open your browser and navigate to `http://localhost:3000`

### Game Mode (Default)

When you first open the app, you'll see the **CipherQuest** landing page:

1. Click **"Start Game"** to begin your cipher adventure
2. You'll start at Level 1 with 10 guesses
3. Each level presents a challenge:
   - **Encrypt Mode**: Given plaintext, encrypt it using the specified cipher
   - **Decrypt Mode**: Given ciphertext, decrypt it to find the original message
4. Enter your answer and click "Submit Answer"
5. Earn points based on:
   - Level difficulty
   - Guesses remaining
   - Hints used (fewer = better)
   - Time taken (faster = better)
6. Progress through 15 levels, unlocking new ciphers and challenges
7. Your progress is automatically saved!

**Game Features:**
- **Guesses**: Start with 10 guesses at Level 1, decreasing by 2 each level (minimum 1)
- **Hints**: Get help when stuck (up to 3 hints per level)
- **Scoring**: Base score = 100 × level, multiplied by performance factors
- **Progress**: Unlock levels sequentially, retry failed levels anytime

### Utility Mode

Switch to Utility Mode from the game or landing page:

1. Select a cipher type from the dropdown
2. Enter the text you want to encrypt or decrypt
3. If required, enter the key/shift value
4. Click "Encrypt" or "Decrypt" to process the text
5. View the result and use the copy or download buttons as needed

## Cipher Details

### Caesar Cipher
- **Requires**: Shift value (0-25)
- **How it works**: Shifts each letter by the specified number of positions
- **Example**: Shift 3, "HELLO" → "KHOOR"

### Polybius Cipher
- **Requires**: No key
- **How it works**: Converts letters to number pairs based on a 5x5 grid
- **Example**: "HELLO" → "23 15 31 31 34"

### Rail Fence Cipher
- **Requires**: Number of rails (rows)
- **How it works**: Arranges text in a zigzag pattern across multiple rails
- **Example**: 3 rails, "HELLO WORLD" → "HOREL OLWLD"

### Transposition Cipher
- **Requires**: Keyword
- **How it works**: Rearranges columns based on alphabetical order of keyword
- **Example**: Key "KEY", "HELLO" → "LOHLE"

### Monoalphabetic Cipher
- **Requires**: 26-letter permutation key (all letters A-Z in any order)
- **How it works**: Maps each letter to a fixed substitution
- **Example**: Key "ZYXWVUTSRQPONMLKJIHGFEDCBA", "HELLO" → "SVOOL"

### Vigenère Cipher
- **Requires**: Keyword
- **How it works**: Uses repeating keyword to shift letters (polyalphabetic)
- **Example**: Key "KEY", "HELLO" → "RIJVS"

### Playfair Cipher
- **Requires**: Keyword
- **How it works**: Uses 5x5 matrix to encrypt digraphs (letter pairs)
- **Note**: I and J share the same position in the matrix
- **Example**: Key "KEYWORD", "HELLO" → "DM YZ ZB"

### Hill Cipher
- **Requires**: Key matrix (2x2 or 3x3 format: "2x2:1,2,3,4" or "3x3:1,2,3,4,5,6,7,8,9")
- **How it works**: Uses matrix multiplication modulo 26
- **Note**: Matrix must be invertible modulo 26
- **Example**: 2x2 matrix "2x2:3,3,2,5", "HELLO" → "ZQZZX"

### Row/Column Transposition
- **Requires**: Keyword
- **How it works**: Writes text row-wise, reads columns by keyword order
- **Example**: Key "CIPHER", "HELLO WORLD" → "HLOOL ELWRD"

## API Endpoints

### Backend API

- `GET /health` - Health check endpoint
- `GET /ciphers` - Get list of supported ciphers with descriptions
- `POST /encrypt` - Encrypt text
  ```json
  {
    "text": "Hello World",
    "cipher_type": "caesar",
    "key": "3"
  }
  ```
- `POST /decrypt` - Decrypt text
  ```json
  {
    "text": "KHOOR ZRUOG",
    "cipher_type": "caesar",
    "key": "3"
  }
  ```

## Project Structure

```
CryptGame-main/
├── backend/
│   ├── ciphers/
│   │   ├── caesar.js
│   │   ├── polybius.js
│   │   ├── railFence.js
│   │   ├── transposition.js
│   │   ├── monoalphabetic.js
│   │   ├── playfair.js
│   │   ├── hill.js
│   │   ├── vigenere.js
│   │   └── rowColumnTransposition.js
│   ├── index.js
│   └── package.json
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── components/
│   │   │   ├── CipherForm.js
│   │   │   ├── CipherTool.js
│   │   │   ├── CipherGame.js
│   │   │   ├── GameLanding.js
│   │   │   ├── ErrorAlert.js
│   │   │   └── ResultDisplay.js
│   │   ├── game/
│   │   │   └── levels.js
│   │   ├── App.js
│   │   ├── App.css
│   │   ├── index.js
│   │   └── index.css
│   ├── package.json
│   ├── tailwind.config.js
│   └── postcss.config.js
└── README.md
```

## Game Mode: CipherQuest Details

### Level Progression

- **Levels 1-2**: Caesar Cipher (easy)
- **Level 3**: Polybius Cipher
- **Level 4**: Rail Fence Cipher
- **Level 5**: Transposition Cipher
- **Level 6**: Monoalphabetic Cipher
- **Level 7**: Vigenère Cipher
- **Level 8**: Playfair Cipher
- **Level 9**: Row/Column Transposition
- **Level 10**: Hill Cipher (2x2)
- **Levels 11-15**: Advanced combinations and harder challenges

### Scoring System

Score calculation:
```
Base Score = 100 × Level
Final Score = Base × GuessFactor × HintPenalty × TimeFactor

Where:
- GuessFactor = RemainingGuesses / TotalGuesses
- HintPenalty = max(0.5, 1 - 0.2 × HintsUsed)
- TimeFactor = max(0.5, 1.5 - TimeSeconds / 60)
```

**Bonus Achievements:**
- 🌟 **Flawless**: Complete level with all guesses remaining and no hints
- ⚡ **Speed Run**: Complete in under 30 seconds
- 🎯 **Perfect Score**: Maximum possible points for the level

### Game Features

- **Progress Persistence**: Your progress is saved in localStorage
- **Level Unlocking**: Levels unlock sequentially as you complete them
- **Retry System**: Failed levels can be retried without losing overall progress
- **Hint System**: Get up to 3 hints per level (affects score)
- **Timer**: Track your time (affects score on higher levels)

### Extending the Game

To add more levels or modify difficulty:

1. Edit `frontend/src/game/levels.js`
2. Modify `generateLevel(level)` function
3. Adjust `CIPHER_DISTRIBUTION` array to change cipher order
4. Update `SAMPLE_TEXTS` for different challenges
5. Modify `generateKey()` to change key complexity

## Technologies Used

- **Frontend**: React, Framer Motion, Tailwind CSS
- **Backend**: Node.js, Express.js
- **Development**: Create React App, Nodemon

## Troubleshooting

### Backend won't start
- Make sure port 8000 is not in use
- Check that all dependencies are installed (`npm install` in backend directory)

### Frontend won't start
- Make sure port 3000 is not in use
- Check that all dependencies are installed (`npm install` in frontend directory)
- Make sure Tailwind CSS is properly configured

### API Connection Issues
- Ensure the backend server is running on port 8000
- Check that CORS is enabled (already configured)
- Verify the API URL in `frontend/src/App.js` matches your backend URL

### Game Progress Lost
- Progress is stored in browser localStorage
- Clearing browser data will reset progress
- Use the "Reset Progress" button in-game to manually reset

### Cipher Validation Errors
- **Hill Cipher**: Ensure matrix is invertible modulo 26 (gcd(det, 26) = 1)
- **Monoalphabetic**: Key must be exactly 26 unique letters
- **Playfair**: I and J are treated as the same letter
- Check key format requirements in the cipher descriptions above

## Author

**Yash Jha**

- LinkedIn: [@yashjha024](https://www.linkedin.com/in/yashjha024/)
- Made with ❤️ for cryptography enthusiasts

## License

ISC

## Contributing

Feel free to submit issues and enhancement requests!

## Acknowledgments

Special thanks to all the cryptography enthusiasts and learners who inspired this project.

## Future Enhancements

- [ ] Multiplayer cipher challenges
- [ ] Leaderboard system
- [ ] More cipher types (AES, RSA basics, etc.)
- [ ] Cipher visualization tools
- [ ] Export/import game progress
- [ ] Achievement system
- [ ] Daily challenges
"# CryptGame" 
