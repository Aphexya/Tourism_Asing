import streamlit as st
import streamlit.components.v1 as components
import os

st.set_page_config(
    page_title="TourismAsing",
    layout="wide",
    initial_sidebar_state="collapsed"
)

# Sembunyikan header/footer bawaan Streamlit
st.markdown("""
    <style>
        #MainMenu, footer, header {visibility: hidden;}
        .block-container {padding: 0 !important;}
    </style>
""", unsafe_allow_html=True)

def read_file(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()

# Baca semua file
css = read_file("style.css")

# Urutan JS wajib dipertahankan sesuai komentar di index.html
js_files = [
    "data.js",
    "js/state.js",
    "js/preprocessing.js",
    "js/nli.js",
    "js/kbf.js",
    "js/cbf.js",
    "js/scoring.js",
    "js/renderer.js",
    "js/evaluation.js",
    "js/main.js",
]
js_combined = "\n".join(read_file(f) for f in js_files)

# Baca index.html lalu replace link external dengan inline
html = read_file("index.html")

# Ganti <link stylesheet> dengan <style> inline
html = html.replace(
    '<link rel="stylesheet" href="style.css" />',
    f"<style>\n{css}\n</style>"
)

# Hapus semua tag <script src="..."> external
import re
html = re.sub(r'<script src="[^"]+"></script>', '', html)

# Inject semua JS sebelum </body>
html = html.replace("</body>", f"<script>\n{js_combined}\n</script>\n</body>")

components.html(html, height=1000, scrolling=True)