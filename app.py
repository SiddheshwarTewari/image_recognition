from flask import Flask, request, jsonify, render_template
import tensorflow as tf
import numpy as np
from PIL import Image
import io
import base64

app = Flask(__name__)
model = tf.keras.models.load_model('mnist_model.h5')

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/predict', methods=['POST'])
def predict():
    data = request.get_json()
    image_data = data['image'].split(',')[1]
    image = Image.open(io.BytesIO(base64.b64decode(image_data)))
    image = image.resize((28, 28)).convert('L')
    image = np.array(image).reshape(1, 28, 28, 1) / 255.0
    prediction = model.predict(image).tolist()[0]
    return jsonify({'prediction': prediction})

if __name__ == '__main__':
    app.run(debug=True)
