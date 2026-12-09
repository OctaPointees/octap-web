Every business account on OctaP starts with a Google sign-in and ends with a verified organization. This page is the whole flow: what the person sees, what each part of OctaP does, and how the eKYC service that checks the CCCD and the face works.

> **Status.** The eKYC service (`ekyc/` in `octap-core`) is built and tested. Core does not call it yet: the onboarding gate, phone verification for business users, the organization's verification status, the 5-organization limit and the manual review queue are the next pieces. The parts marked _(to build)_ below don't exist yet.

## The flow at a glance

```
Google sign-in
   │
   ▼
First profile set-up (required before anything else)
   ├─ create an organization, choose its type
   ├─ organization details   (household: CCCD + name · company: tax ID, name, address, representative, website)
   ├─ verify a phone number  (6-digit SMS code)
   ├─ first and last name    (only if not set up yet)
   └─ done → organization exists, status "not verified"
   │
   ▼
Verify the organization (eKYC)
   ├─ personal details
   ├─ photos of both sides of the CCCD
   ├─ liveness: a few actions in front of the camera
   └─ verify
        ├─ company:    the person must be the legal representative
        ├─ household:  the person passing eKYC is enough
        └─ failed or unsure → documents go to a System Admin for manual review
```

## 1. First profile set-up

After the Google sign-in succeeds, the person must finish this before they can use the dashboard _(gate: to build)_.

| Step | Collected | Notes |
| --- | --- | --- |
| Organization | Name, type | Type is `INDIVIDUAL_HOUSEHOLD` or `COMPANY` and never changes once set |
| Details, household | CCCD (required), full name or organization name (required) | CCCD is stored encrypted (AES-256-GCM), only its last 4 digits are shown |
| Details, company | Tax ID (required), company name (required, filled from the tax ID _(lookup: to build)_), address, legal representative, website | |
| Phone | Phone number, then a 6-digit code by SMS | Core's one-time codes (OCT-423); staging delivers them as test messages, not real SMS |
| Personal | First name, last name (required) | Only shown when the profile isn't set up yet |

**Rules** _(to build unless noted)_:

- A phone number, a CCCD and a tax ID each belong to **one account only**. Stored CCCDs are encrypted with a random IV, so the check needs an HMAC of the number next to it.
- An account creates **at most 5 organizations**.
- The **Enterprise** plan is only for organizations verified as a company.

## 2. Verifying the organization (eKYC)

The new organization shows **not verified** until this passes. The app collects the photos, Core sends them to the eKYC service, and Core records the result.

```
Business app ──photos──► Core (api.octap.biz) ──inside the VPC──► eKYC service
                         │  issues the challenge                    │ reads the card
                         │  refuses a reused challenge              │ checks liveness
                         │  stores status + reasons                 │ matches the face
                         ◄──────────── passed / review / failed ────┘
```

The eKYC service has **no public address**: only Core's tasks can reach it, with a shared key. It keeps nothing: photos are processed in memory and dropped with the answer.

### What the person does

1. **Personal details**: what they type is sent as the expected ID number and name.
2. **The CCCD**: a photo of the front, then the back.
3. **Liveness**: the app shows a short list of actions, one photo each. Always "look at the camera" first, then 3 of _turn left_, _turn right_, _close your eyes_, _smile_, in a random order. The list comes from Core, signed, and is valid for 5 minutes.
4. **Verify**: the result comes back in a few seconds.

### What the service checks

| Check | How |
| --- | --- |
| **Read the card** | The QR code printed on the front of chip cards first, read from the photo (ID, name with diacritics, birth date, sex, address, issue date). Then the back's machine-readable zone (MRZ), keeping only fields whose check digit passes. Plain Vietnamese OCR of the front only if neither works. If the QR code and the MRZ disagree, that's flagged. The NFC chip is not read: that needs the phone to touch the card, so it would be a mobile-app feature |
| **Each photo** | Exactly one face, sharp and lit enough, the requested action done, and the same person as in the first photo |
| **Real person, not a photo or screen** | Two anti-spoofing models (MiniFASNet) on the photos facing the camera |
| **Same person as the card** | The first photo against the card's portrait (face embeddings, cosine similarity; 0.363 or more is a match) |
| **Same person as typed** | The card's ID must equal the typed ID; the name is compared without diacritics |

### The answer

| Status | When | What Core does |
| --- | --- | --- |
| `passed` | Every check passed | Marks the organization verified _(to build)_ |
| `review` | Something is unsure: face match close to the threshold, card read by OCR only, the two card sources disagree, name differs, card expired, no portrait found | Sends it to manual review _(to build)_ |
| `failed` | A clear failure: forged or expired challenge, no face or several faces, an action not done, someone else in a photo, spoof suspected, face doesn't match, ID differs from what was typed | Lets the person retry; repeated failures go to manual review _(to build)_ |

Every answer lists its `reasons`, for example `face_match_uncertain` or `action_not_performed`. The full list is in `ekyc/README.md` in `octap-core`.

### Then: who may verify the organization

- **Company**: the person who passed eKYC must be the legal representative entered for the company. Core sends the representative's name and CCCD as the expected values.
- **Household business**: the owner passing eKYC is enough.
- **Failed or unsure**: the person sends the related documents for a System Admin to review by hand. Today that's by email; a review queue in the admin app, with the documents stored encrypted and deleted after the decision, would keep a record of who decided what.

## The eKYC service

| | |
| --- | --- |
| Code | `octap-core/ekyc/` (Python, FastAPI), tests in its Docker build |
| Runs on | Staging's ECS cluster, 1 vCPU / 2 GB, one task; started and stopped with the rest of staging |
| Reached at | `http://ekyc.octap-staging.internal:8080`, from Core's tasks only |
| Auth | `Authorization: Bearer <EKYC_SERVICE_KEY>`, a secret in AWS Secrets Manager shared with Core |
| Models | YuNet and SFace (OpenCV), MediaPipe Face Landmarker, MiniFASNet, Tesseract. All allow commercial use; see `ekyc/THIRD_PARTY_NOTICES.md` |
| Infra | `infra/staging/ekyc.tf`, deploy with `infra/deploy-ekyc.sh`; steps in `infra/README.md` → "The eKYC service" |

### Its API

| Route | For |
| --- | --- |
| `GET /health` | ECS's health check (no key) |
| `POST /v1/liveness/challenges` | A signed, random list of actions |
| `POST /v1/selfie/check` | Feedback on one selfie before the real capture (face found, blur, light, facing the camera, spoof score) |
| `POST /v1/id-cards/read` | Read a CCCD from its two sides |
| `POST /v1/verifications` | The whole check: challenge token, one photo per action, both sides of the card, expected ID and name |

### Try it on your laptop

```sh
cd octap-core
docker build --target test ekyc          # builds and runs the tests
docker build -t octap-ekyc ekyc
docker run --rm -p 8080:8080 -e EKYC_SERVICE_KEY=dev-key octap-ekyc
curl localhost:8080/health
```

Use your own photos or made-up test cards. Never put a real person's CCCD or face photos in a repository, a ticket or a chat.

## Known limits

- **Thresholds are defaults.** They need tuning on real captures (different phones, light, real and spoofed attempts) before going live.
- **Liveness uses still photos, not video.** A prepared photo of each action could pass the action check; the anti-spoofing models and the random order are what stand against it.
- **Old cards without a chip** have no QR code or MRZ, so they're read by OCR and go to review.
- **No check that the card itself is genuine** (no NFC chip reading, no forgery detection).
