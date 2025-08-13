const express = require('express');
const multer = require('multer');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const { createCanvas, loadImage } = require('canvas');
const path = require('path');

const app = express();
const upload = multer({ dest: 'uploads/' });

// تأكد من وجود مجلد output
const outputDir = path.join(__dirname, 'output');
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir);
}

app.post('/segment-wall', upload.single('image'), async (req, res) => {
    const imagePath = req.file.path;

    const form = new FormData();
    form.append('file', fs.createReadStream(imagePath));

    try {
        const response = await axios.post(
            'https://detect.roboflow.com/pittura-ovkcb/8?api_key=yKQw3mCAHj7gClcBJzuk',
            form,
            { headers: form.getHeaders() }
        );

        const prediction = response.data.predictions[0];
        if (!prediction || !prediction.points) {
            return res.status(400).json({ error: 'لم يتم اكتشاف الجدار.' });
        }

        const img = await loadImage(imagePath);
        const canvas = createCanvas(img.width, img.height);
        const ctx = canvas.getContext('2d');

        ctx.drawImage(img, 0, 0);

        const points = prediction.points;

        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.closePath();

        ctx.fillStyle = 'rgba(0, 128, 255, 0.4)';
        ctx.fill();

        const outputFile = path.join(outputDir, `colored-wall-${Date.now()}.png`);
        const out = fs.createWriteStream(outputFile);
        const stream = canvas.createPNGStream();
        stream.pipe(out);

        out.on('finish', () => {
            res.json({
                message: '✅ image save succefully',
                file: outputFile,
                points
            });
        });
    } catch (error) {
        console.error('Error:', error.response?.data || error.message);
        res.status(500).json({ error: 'فشل في المعالجة.' });
    } finally {
        fs.unlinkSync(imagePath); // حذف الصورة الأصلية المؤقتة
    }
});

app.listen(3000, () => {
    console.log('✅ Server running at http://localhost:3000');
});
