import os
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request
from datetime import datetime

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION_SEC = 300  # Cache for 5 minutes

# Memory cache for parsed feed entries
_cache = {
    "data": None,
    "last_fetched": None
}

def parse_xml_feed(xml_content):
    """
    Parses the Atom RSS feed and extracts individual updates from the HTML content.
    """
    try:
        root = ET.fromstring(xml_content)
    except Exception as e:
        print(f"XML parsing error: {e}")
        return []
    
    # Namespace dictionary for Atom feed
    ns = {'ns': 'http://www.w3.org/2005/Atom'}
    
    parsed_entries = []
    
    # Atom entries contain release notes
    for entry in root.findall('ns:entry', ns):
        title_el = entry.find('ns:title', ns)
        date_str = title_el.text.strip() if title_el is not None else "Unknown Date"
        
        updated_el = entry.find('ns:updated', ns)
        updated_val = updated_el.text.strip() if updated_el is not None else ""
        
        # Extract link
        link_el = entry.find('ns:link[@rel="alternate"]', ns)
        if link_el is None:
            link_el = entry.find('ns:link', ns)
        link = link_el.attrib.get('href', '').strip() if link_el is not None else ""
        
        # Extract HTML content
        content_el = entry.find('ns:content', ns)
        content_html = content_el.text if content_el is not None else ""
        
        if not content_html:
            continue
            
        soup = BeautifulSoup(content_html, 'html.parser')
        
        # Check if the content contains <h3> section headers.
        # Often a single date entry has multiple updates like <h3>Feature</h3>, <h3>Issue</h3>, etc.
        headers = soup.find_all(['h3', 'h4'])
        
        if not headers:
            # If no subheaders, treat the entire entry content as a single update
            text_content = soup.get_text(separator=' ').strip()
            # Normalize whitespace
            text_content = " ".join(text_content.split())
            
            parsed_entries.append({
                "date": date_str,
                "raw_date": updated_val,
                "type": "General",
                "html": content_html,
                "text": text_content,
                "link": link
            })
        else:
            # Split the content by the <h3> headers to extract specific updates
            for header in headers:
                update_type = header.get_text().strip()
                
                # Gather all HTML sibling elements until the next header
                sibling_html = []
                sibling_text = []
                curr = header.next_sibling
                while curr and curr.name not in ['h3', 'h4']:
                    if curr.name:
                        sibling_html.append(str(curr))
                        sibling_text.append(curr.get_text().strip())
                    elif isinstance(curr, str) and curr.strip():
                        sibling_html.append(curr)
                        sibling_text.append(curr.strip())
                    curr = curr.next_sibling
                
                update_html = "".join(sibling_html).strip()
                update_text = " ".join([t for t in sibling_text if t]).strip()
                update_text = " ".join(update_text.split())
                
                # Append the specific sub-update
                parsed_entries.append({
                    "date": date_str,
                    "raw_date": updated_val,
                    "type": update_type,
                    "html": f"<h3>{update_type}</h3>{update_html}" if update_html else f"<h3>{update_type}</h3>",
                    "text": update_text,
                    "link": link
                })
                
    return parsed_entries

def fetch_and_parse_notes(force=False):
    """
    Fetches the RSS feed (with User-Agent) and updates the in-memory cache if expired or forced.
    """
    global _cache
    now = datetime.now()
    
    # Serve cached data if valid and force is False
    if not force and _cache["data"] is not None and _cache["last_fetched"] is not None:
        delta = (now - _cache["last_fetched"]).total_seconds()
        if delta < CACHE_DURATION_SEC:
            return _cache["data"]
            
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }
    
    try:
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
        xml_content = response.content
        
        parsed_entries = parse_xml_feed(xml_content)
        if parsed_entries:
            _cache["data"] = parsed_entries
            _cache["last_fetched"] = now
            return parsed_entries
    except Exception as e:
        print(f"Error fetching or parsing BigQuery release feed: {e}")
        # Fallback to expired cache if available
        if _cache["data"] is not None:
            return _cache["data"]
            
    return []

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    force = request.args.get('refresh', 'false').lower() == 'true'
    notes = fetch_and_parse_notes(force=force)
    
    last_updated_str = None
    if _cache["last_fetched"]:
        last_updated_str = _cache["last_fetched"].strftime("%Y-%m-%d %H:%M:%S")
        
    return jsonify({
        "success": True,
        "count": len(notes),
        "notes": notes,
        "last_updated": last_updated_str
    })

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
