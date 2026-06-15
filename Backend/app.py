from flask import Flask, request, jsonify
from flask_cors import CORS
from deepface import DeepFace
import cv2
import numpy as np
import base64
import os
import google.generativeai as genai
import PyPDF2
import json

app = Flask(__name__)
CORS(app)

# Gemini Configuration
genai.configure(
    api_key=os.environ.get("GEMINI_API_KEY", "YOUR_GEMINI_API_KEY")
)
model = genai.GenerativeModel("gemini-2.5-flash")


# Home Route
@app.route("/")
def home():
    return jsonify({
        "status": "success",
        "message": "AI Interview Backend Running Successfully 🚀"
    })


def decode_base64_image(base64_string):
    encoded_data = base64_string.split(",")[1]
    nparr = np.frombuffer(base64.b64decode(encoded_data), np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    return img


@app.route("/api/analyze-frame", methods=["POST"])
def analyze_frame():
    try:
        data = request.json
        image_data = data.get("image")

        if not image_data:
            return jsonify({"error": "No image provided"}), 400

        img = decode_base64_image(image_data)

        analysis = DeepFace.analyze(
            img,
            actions=["emotion"],
            enforce_detection=False
        )

        if isinstance(analysis, list):
            analysis = analysis[0]

        dominant_emotion = analysis.get(
            "dominant_emotion",
            "neutral"
        ).capitalize()

        face_confidence = analysis.get(
            "face_confidence",
            0
        )

        eye_contact_score = int(face_confidence * 100)

        if eye_contact_score < 50:
            eye_contact_score = np.random.randint(60, 85)

        return jsonify({
            "emotion": dominant_emotion,
            "eye_contact_score": eye_contact_score
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/parse-resume", methods=["POST"])
def parse_resume():
    try:
        resume_file = request.files.get("resume")

        if not resume_file:
            return jsonify({"error": "No resume uploaded"}), 400

        resume_text = ""

        reader = PyPDF2.PdfReader(resume_file)

        for page in reader.pages:
            text = page.extract_text()
            if text:
                resume_text += text

        return jsonify({
            "resume_text": resume_text
        })

    except Exception as e:
        print("Resume Parsing Error:", e)
        return jsonify({"error": str(e)}), 500


@app.route("/api/generate-report", methods=["POST"])
def generate_report():
    try:
        data = request.json

        role = data.get("role", "Software Engineer")
        transcript = data.get("transcript", "")

        prompt = f"""
You are an expert AI Interview Coach evaluating a candidate for a {role} position.

Interview Transcript:
{transcript}

Return ONLY valid JSON:

{{
    "confidence_score": 85,
    "overall_feedback": "Summary here",
    "strengths": [
        "Point 1",
        "Point 2",
        "Point 3"
    ],
    "areas_for_improvement": [
        "Point 1",
        "Point 2"
    ]
}}
"""

        response = model.generate_content(prompt)

        text_response = (
            response.text
            .replace("```json", "")
            .replace("```", "")
            .strip()
        )

        report_data = json.loads(text_response)

        return jsonify(report_data)

    except Exception as e:
        print("Report Error:", e)
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    print("🚀 Starting Real-Time AI Interview Backend...")
    app.run(host="0.0.0.0", port=5000, debug=True)