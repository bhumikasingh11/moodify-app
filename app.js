const express = require('express');
const mysql = require('mysql2');
const app = express();
const PORT = 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.set('view engine', 'ejs');

// ========== DATABASE CONNECTION (Works locally + Railway) ==========
const db = mysql.createConnection({
    host: process.env.MYSQLHOST || 'localhost',
    user: process.env.MYSQLUSER || 'root',
    password: process.env.MYSQLPASSWORD || 'Sql@123456',
    database: process.env.MYSQLDATABASE || 'spotify_mood',
    port: process.env.MYSQLPORT || 3306
});

db.connect((err) => {
    if (err) {
        console.log('⚠️ Database not connected - app running in offline mode');
        console.log('Error:', err.message);
    } else {
        console.log('✅ MySQL connected');
        
        // Create table if not exists
        const createTable = `
            CREATE TABLE IF NOT EXISTS search_history (
                id INT PRIMARY KEY AUTO_INCREMENT,
                song_name VARCHAR(200),
                artist VARCHAR(200),
                mood VARCHAR(50),
                language VARCHAR(50),
                search_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`;
        
        db.query(createTable, (err) => {
            if (err) console.log('Table creation error:', err.message);
            else console.log('✅ Table ready');
        });
    }
});

// ========== SAVE TO DATABASE ==========
function saveHistory(songName, artist, mood, language) {
    if (db && db.state === 'authenticated') {
        const query = 'INSERT INTO search_history (song_name, artist, mood, language) VALUES (?, ?, ?, ?)';
        db.query(query, [songName, artist, mood, language], (err) => {
            if (err) console.log('Save error:', err.message);
        });
    }
}
// Mood detection
function detectMood(songName, artist) {
    const text = (songName + ' ' + artist).toLowerCase();
    
    const sadKeywords = ['someone like you', 'adele', 'fix you', 'coldplay', 'tum hi ho', 'arijit', 'channa mereya', 'sad', 'cry', 'hurt', 'let her go'];
    const romanticKeywords = ['perfect', 'ed sheeran', 'all of me', 'john legend', 'love story', 'taylor swift', 'love', 'heart', 'romantic'];
    const energeticKeywords = ['shape of you', 'uptown funk', 'bruno mars', 'believer', 'imagine dragons', 'dance', 'party', 'badtameez', 'rowdy baby'];
    const angryKeywords = ['lose yourself', 'eminem', 'in the end', 'linkin park', 'numb', 'angry', 'rage'];
    
    for (let kw of sadKeywords) if (text.includes(kw)) return { mood: 'Sad', emoji: '😢', color: '#93c5fd', confidence: 88, description: 'Melancholic melody with emotional lyrics' };
    for (let kw of romanticKeywords) if (text.includes(kw)) return { mood: 'Romantic', emoji: '💕', color: '#f472b6', confidence: 90, description: 'Heartfelt lyrics with soft melody' };
    for (let kw of energeticKeywords) if (text.includes(kw)) return { mood: 'Energetic', emoji: '⚡', color: '#fb923c', confidence: 92, description: 'Upbeat tempo with high energy' };
    for (let kw of angryKeywords) if (text.includes(kw)) return { mood: 'Angry', emoji: '😠', color: '#ef4444', confidence: 85, description: 'Intense vocals with aggressive beat' };
    
    return { mood: 'Happy', emoji: '😊', color: '#fbbf24', confidence: 85, description: 'Bright cheerful melody with positive vibes' };
}

// ========== RANDOM SONG GENERATOR ==========
// This function returns DIFFERENT songs EVERY time
function getRandomSongs(mood, language, count = 5) {
    // Large song database
    const songDB = {
        happy_english: ['Happy - Pharrell Williams', 'Good as Hell - Lizzo', "Can't Stop the Feeling - Justin Timberlake", 'Uptown Funk - Bruno Mars', 'Walking on Sunshine', 'Here Comes the Sun', "Don't Worry Be Happy", 'I Wanna Dance with Somebody', 'Shake It Off', 'Dance Monkey', 'Sugar', 'Counting Stars', 'Dynamite', 'Levitating', 'Blinding Lights'],
        happy_hindi: ['Badtameez Dil - Benny Dayal', 'Kala Chashma - Amar Arshi', 'Subha Hone Na De - Mika Singh', 'The Punjaabban Song - Gurdas Maan', 'Morni Banke - Guru Randhawa', 'Ghungroo - Hrithik Roshan', 'Dil Chori - Yo Yo Honey Singh', 'Kar Gayi Chull', 'High Rated Gabru', 'Laung Laachi', 'Proper Patola', 'Brown Munde'],
        happy_tamil: ['Rowdy Baby - Dhanush', 'Vaathi Coming - Anirudh', 'Arabic Kuthu - Anirudh', 'Enjoy Enjaami - Dhee', 'Ethir Neechal - Anirudh', 'Once Upon a Time', 'Mersal Arasan', 'Naan Ready', 'Jalabulajangu', 'Kutty Story'],
        
        sad_english: ['Someone Like You - Adele', 'Fix You - Coldplay', 'Say Something', 'Hurt - Johnny Cash', 'Stay With Me', 'Let Her Go', 'All I Want', 'Hello - Adele', 'When I Was Your Man', 'The Scientist', 'Breakeven'],
        sad_hindi: ['Tum Hi Ho - Arijit Singh', 'Channa Mereya - Arijit Singh', 'Agar Tum Saath Ho', 'Kal Ho Naa Ho', 'Tera Ban Jaunga', 'Muskurane', 'Samjhawan', 'Janam Janam', 'Phir Le Aya Dil', 'Hasi', 'Kaise Hua'],
        sad_tamil: ['Nee Partha', 'Kanave Kanave', 'Unna Ippo Paakanum', 'Ava Enna', 'Yeno Yeno', 'Oru Naalil', 'Po Nee Po', 'Thalli Pogathey', 'Nee Kavithaigal'],
        
        energetic_english: ['Shape of You - Ed Sheeran', 'Believer - Imagine Dragons', 'Thunder', 'Radioactive', 'Centuries', "Can't Hold Us", 'Lose Yourself', 'Till I Collapse', 'Eye of the Tiger', 'Stronger', 'We Will Rock You', 'Remember the Name'],
        energetic_hindi: ['Malang - Dangal', 'Swag Se Swagat', 'Muqabla', 'Garmi', 'Apna Time Aayega', 'Asli Hip Hop', 'India 91 - Divine', 'Mauja', 'Goat', 'Born to Shine', 'Lemonade'],
        energetic_tamil: ['Vaathi Coming', 'Rowdy Baby', 'Arabic Kuthu', 'Naan Ready', 'Thalaivarr', 'Master the Blaster', 'Jalabulajangu', 'Once Upon a Time', 'Mersal Arasan'],
        
        romantic_english: ['Perfect - Ed Sheeran', 'All of Me - John Legend', 'Thinking Out Loud', 'Love Story', 'Just the Way You Are', 'I Will Always Love You', 'Your Song', 'A Thousand Years', "Say You Won't Let Go", 'Photograph'],
        romantic_hindi: ['Tum Hi Ho', 'Tera Ban Jaunga', 'Agar Tum Saath Ho', 'Kal Ho Naa Ho', 'Janam Janam', 'Muskurane', 'Samjhawan', 'Phir Le Aya Dil', 'Tum Jo Aaye'],
        romantic_tamil: ['Mental Manadhil', 'Thalli Pogathey', 'Hosanna', 'Ava Enna', 'Nee Partha', 'Unakkenna Venum', 'Po Nee Po', 'Kannazhaga', 'Nee Kavithaigal'],
        
        angry_english: ['Lose Yourself - Eminem', 'Till I Collapse', 'In the End', 'Numb', 'Bring Me to Life', 'Headstrong', 'Break Stuff', 'Down with the Sickness', 'Bodies', 'Last Resort'],
        angry_hindi: ['Apna Time Aayega', 'Asli Hip Hop', 'India 91 - Divine', 'Swag Se Swagat', 'Malang', 'Muqabla', 'Ghungroo', 'Mauja', 'Born to Shine'],
        angry_tamil: ['Vaathi Coming', 'Naan Ready', 'Thalaivarr', 'Master the Blaster', 'Rowdy Baby', 'Arabic Kuthu', 'Jalabulajangu', 'Once Upon a Time']
    };
    
    // Build key
    let key = `${mood.toLowerCase()}_${language}`;
    if (mood === 'Happy') key = `happy_${language}`;
    else if (mood === 'Sad') key = `sad_${language}`;
    else if (mood === 'Energetic') key = `energetic_${language}`;
    else if (mood === 'Romantic') key = `romantic_${language}`;
    else if (mood === 'Angry') key = `angry_${language}`;
    
    // Get songs or fallback to English
    let songs = songDB[key] || songDB[`${mood.toLowerCase()}_english`] || songDB.happy_english;
    
    // SHUFFLE each time - this ensures different songs every request!
    for (let i = songs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [songs[i], songs[j]] = [songs[j], songs[i]];
    }
    
    // Return first 'count' songs
    return songs.slice(0, count);
}

// Routes
app.get('/', (req, res) => {
    res.render('index');
});

app.post('/predict', (req, res) => {
    const { songName, artist, language } = req.body;
    const result = detectMood(songName, artist);
    saveHistory(songName, artist, result.mood, language);
    
    res.render('result', {
        songName, artist, language,
        mood: result.mood, emoji: result.emoji,
        color: result.color, confidence: result.confidence,
        description: result.description
    });
});

app.post('/playlist', (req, res) => {
    const { mood, language } = req.body;
    const playlist = getRandomSongs(mood, language, 5);
    
    res.render('playlist', { mood, language, playlist });
});

app.listen(PORT, () => {
    console.log(`🎵 Moodify running at http://localhost:${PORT}`);
});