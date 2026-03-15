# EmailJS setup for Forgot Password emails

1. **Create an account** at [emailjs.com](https://www.emailjs.com) and sign in.

2. **Add an Email Service** (Dashboard → Email Services): connect Gmail, Outlook, or another provider.

3. **Create an Email Template** (Dashboard → Email Templates):
   - **Name:** e.g. "Password reset"
   - **To Email:** must be a template variable so the recipient is set. Use exactly **`{{to_email}}`** (or `{{user_email}}` / `{{email}}`). Do not leave "To Email" blank or the error "The recipients address is empty" will occur.
   - **Subject:** e.g. `Reset your password – Infirmary`
   - **Content (HTML):** use `{{reset_link}}` for the link, e.g.:
   ```html
   <p>You requested a password reset.</p>
   <p><a href="{{reset_link}}">Reset password</a></p>
   <p>This link expires in 1 hour. If you didn't request this, ignore this email.</p>
   ```
   Save the template and note the **Template ID**.

4. **Get your keys** (Dashboard → Account → General):
   - **Public Key** (User ID)
   - **Private Key** (create one under Account → Security; required for server-side sending)

5. **Enable server-side API** (Dashboard → Account → Security):
   - Turn **on** “Allow server-side API calls”.

6. **Add to `.env`** in the server folder:
   ```env
   FRONTEND_URL=http://localhost:5173
   EMAILJS_SERVICE_ID=your_service_id
   EMAILJS_TEMPLATE_ID=your_template_id
   EMAILJS_PUBLIC_KEY=your_public_key
   EMAILJS_PRIVATE_KEY=your_private_key
   ```

7. Restart the server. Forgot-password emails will be sent via EmailJS.

If any of these are missing, the server will log the reset link in the console instead of sending an email.
