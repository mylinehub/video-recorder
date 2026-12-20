#!/bin/bash
cd "$(dirname "$0")"
echo "Starting MyMathGuide YouTube Presenter Studio..."
echo "Press Ctrl+C to stop the server."
(sleep 1.2 && open "http://localhost:8000") &
python3 studio/server.py
