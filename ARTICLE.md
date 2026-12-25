# Saheli AI: A Hindi-first safety companion for girls, built on AWS

**Live demo:** <YOUR_AMPLIFY_URL>

**For reviewers:** the app opens as a working calculator. On first use type `1234` and press `=` to set your own PINs.

## The problem
Many girls in Tier-2 and Tier-3 cities feel unsafe in two places: on the road and on their phones. Pressing a visible SOS button while someone is watching is hard, most safety apps are not built around Hindi, and blackmail victims often do not know where to report.

## What Saheli AI does
- Opens as a calculator; a secret PIN unlocks it
- SOS with a 5-second cancel window, audio recording and one-tap SMS/WhatsApp to 3 trusted contacts
- A duress PIN that looks like the alert stopped, while the live link keeps warning the family
- Shake and "Saheli bachao" voice trigger, fake call, siren
- Trip check-in timer, nearby police and hospitals from OpenStreetMap
- Low-battery email with last location (Chrome on Android, app open)
- Safety map with anonymous, unverified community reports and a suggested route
- Evidence vault and snatcher photo, kept on the phone
- Cyber help: blackmail steps, fake profile guide, complaint draft, message and photo detail checks

- AI Saheli (Amazon Bedrock) answers safety questions and reviews threatening messages; Amazon Translate offers Indian languages. Text is sent to AWS only when she taps the button.

- Optional auto SMS via Amazon SNS, login and contact backup via Amazon Cognito, app language switch and a visual photo review via Amazon Bedrock (a guess, not deepfake detection)

## What makes it different
- **AWS Pehra:** the check-in timer runs on AWS. If the phone is switched off or snatched before she confirms arrival, the family still gets an email.
- **Saboot Muhar:** only a file's SHA-256 fingerprint is sent to AWS with a server time, so she can later show the same file existed then. The file never leaves her phone. This is not a legal guarantee.

## Architecture
Phone (installable web app on **AWS Amplify Hosting**) -> **AWS Lambda** Function URL -> **Amazon DynamoDB**

**Amazon EventBridge Scheduler** runs Lambda every minute to find missed check-ins, and **Amazon SNS** emails the family.

- The live tracking link is encrypted on the phone with AES-GCM.
- Pehra is opt-in and different: its email needs the last location, so AWS can read that one. It is set to expire after 24 hours.
- The key lives in the part of the tracking link after `#`, which browsers do not send to servers. For live tracking, DynamoDB holds only ciphertext.
- Each session has its own write token (only its hash is stored), so someone with the view link cannot overwrite the location through the API without it.
- Records expire after 6 hours from the last update; DynamoDB TTL then removes them.

## What I learned
<2-3 lines in your own words: what was hard, what you fixed>

## Honest limits
- SMS and WhatsApp need one tap on Send.
- Voice, shake and tracking work only while the app is open. Voice recognition may need internet.
- With no mobile signal, the phone cannot send anything. A Pehra already armed on AWS will still email the family.
- Email is not instant, and family members may miss it.
- The photo and message checks are simple rules, not AI, and are not proof of anything.
- This is a hackathon prototype. In an emergency, call 112.

## Next
Android app with background triggers, deepfake detection, regional languages.

Built by Akash Kumar, Team NIRBHAYA X, with help from AI coding tools.
