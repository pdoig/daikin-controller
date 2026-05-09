The timer endpoint uses `PUT` but Sensibo's API needs slightly different handling for it. Let me fix the proxy function to handle the timer correctly.

The real issue is more likely in the Netlify function itself — `DELETE` requests with a body can fail, and the proxy needs to handle empty bodies more carefully. Let me fix the function:

Fixed. The problem was the proxy wasn't handling `PUT` and `DELETE` requests properly — it was also crashing if Sensibo returned non-JSON responses.

**To update your live app:**
1. Download the new zip
2. Unzip it
3. Go to your GitHub repo
4. Open the `netlify/functions/sensibo.js` file → click the pencil ✏️ edit icon
5. Replace the entire contents with the new version from the downloaded file
6. Click **Commit changes**
7. Netlify will redeploy automatically in ~1 minute

The sleep timer should work after that!
