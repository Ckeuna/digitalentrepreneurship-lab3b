// Import required modules
const express = require('express');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const createSupabase = () => createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

const app = express();
app.use(express.json());

// Serve static files from React build folder
app.use(express.static(path.join(__dirname, '../client/build')));

// ========================================================
// Authentication Routes using Supabase Auth
// ========================================================

// Registration endpoint using Supabase Auth
app.post('/register', async (req, res) => {
    const { name, email, password } = req.body;
    console.log(`Received registration request for email: ${email}`);

    // Email validation
    const emailPattern = /@(spelman\.edu|morehouse\.edu)$/;
    if (!emailPattern.test(email)) {
        return res.status(400).json({ success: false, message: 'Email must end with @spelman.edu or @morehouse.edu.' });
    }

    try {
        // Register user in Supabase Auth
        const { data, error } = await createSupabase().auth.signUp({
            email,
            password,
            options: { data: { name } } // Store additional user info
        });

        if (error) throw error;

        res.json({ success: true, message: 'Registration successful. Check your email for verification.' });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ success: false, message: error.message || 'Error registering user' });
    }
});

// Login endpoint
app.post('/login', async (req, res) => {
    const { email, password } = req.body;
    console.log(`Received login request for email: ${email}`);

    try {
        const { data, error } = await createSupabase().auth.signInWithPassword({ email, password });
        if (error) throw error;

        res.json({ success: true, message: 'Login successful', user: data.user, name: data.user.user_metadata?.name || 'User', accessToken: data.session.access_token });
    } catch (error) {
        console.error('Login error:', error);
        res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
});

// Email verification using 6-digit code
app.post('/verify', async (req, res) => {
    const { email, verificationCode } = req.body;
    console.log("Received email verification request");

    try {
        const { data, error } = await createSupabase().auth.verifyOtp({
            email,
            token: verificationCode,
            type: 'signup'
        });

        if (error) {
            console.error('Verification failed:', error);
            return res.status(400).json({ success: false, message: 'Invalid verification code.' });
        }

        res.json({ success: true, message: 'Email verified successfully', accessToken: data.session.access_token });
    } catch (error) {
        console.error('Verification error:', error);
        res.status(500).json({ success: false, message: 'Error verifying email' });
    }
});

// Check the user's access token before accessing the message board.
async function requireUser(req, res, next) {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) {
        return res.status(401).json({ success: false, message: 'Please log in first.' });
    }
    try {
        const { data, error } = await createSupabase().auth.getUser(token);
        if (error || !data.user) {
            return res.status(401).json({ success: false, message: 'Please log in again.' });
        }
        req.user = data.user;
        next();
    } catch (error) {
        return res.status(401).json({ success: false, message: 'Unable to verify your login.' });
    }
}

app.get('/messages', requireUser, async (req, res) => {
    try {
        const { data, error } = await createSupabase().from('messages').select('*')
            .order('created_at', { ascending: false }).limit(20);
        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(500).json({ success: false, message: 'Unable to load messages.' });
    }
});

app.post('/messages', requireUser, async (req, res) => {
    const { text } = req.body;
    if (typeof text !== 'string' || !text.trim() || text.trim().length > 500) {
        return res.status(400).json({ success: false, message: 'Enter a message between 1 and 500 characters.' });
    }
    // Use the verified account name rather than trusting a name from the browser.
    const name = req.user.user_metadata?.name || 'User';
    try {
        const { data, error } = await createSupabase().from('messages')
            .insert({ name, text: text.trim() }).select().single();
        if (error) throw error;
        res.status(201).json(data);
    } catch (error) {
        res.status(500).json({ success: false, message: 'Unable to post message.' });
    }
});

// Fallback route to serve React frontend for any unmatched routes
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/build/index.html'));
});

// Start the server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});