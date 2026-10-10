# Requirements: Guest Request Form

Source: Project Charter, section 3, "Guest request flow" and "Hotel guests".

## 1. What the guest fills in

| Field | Required? | Rule |
|---|---|---|
| Category | Yes | One of the categories that are currently active. |
| Description | Yes | 1 to 500 characters after leading and trailing spaces are removed. |
| Photo | No | At most one image, JPEG, PNG or WebP, up to 5 MB. |

The room is not a field. It comes from the QR token ([backend-qr-access.md](backend-qr-access.md), D-QR-2).

## 2. User stories

Each scenario maps to one functional test under `tests/`.

### US-FORM-01. Choose a category

As a **guest**, I want to **pick what kind of help I need from a short list**, so that **my request goes to the right team**.

* **Scenario 1.1: only active categories are offered**  
  Given three active categories and one deactivated category  
  When the guest opens the form  
  Then the list shows the three active categories, with their names in the selected language
* **Scenario 1.2: no category chosen**  
  Given a form with a description and no category  
  When the guest submits it  
  Then the API returns HTTP 400, the category field shows an error and no request is created

### US-FORM-02. Describe what I need

As a **guest**, I want to **write what I need in my own words**, so that **staff arrive prepared**.

* **Scenario 2.1: description is kept as written**  
  Given a valid category and the description "The bathroom tap is leaking"  
  When the guest submits the form  
  Then the request is created and its description is exactly that text
* **Scenario 2.2: empty or too long**  
  Given a description that is empty, only spaces, or longer than 500 characters  
  When the guest submits the form  
  Then the API returns HTTP 400, the description field shows an error and no request is created

### US-FORM-03. Attach a photo

As a **guest**, I want to **add a photo of the problem**, so that **I do not have to explain it in words**.

* **Scenario 3.1: request with a photo**  
  Given a 2 MB JPEG  
  When the guest submits the form with it  
  Then the request is created, and the staff of that department can open the photo from the request
* **Scenario 3.2: request without a photo**  
  Given no photo  
  When the guest submits a valid form  
  Then the request is created
* **Scenario 3.3: file not accepted**  
  Given a PDF file, or an image larger than 5 MB  
  When the guest submits the form with it  
  Then the API returns HTTP 400, no request is created, and the category and description the guest entered are still in the form
* **Scenario 3.4: photos are not public** (D-FORM-2)  
  Given a request with a photo  
  When someone opens the photo address without a staff login and without the QR token of that room  
  Then the photo is not returned

### US-FORM-04. Submit and get a confirmation

As a **guest**, I want to **see at once that my request was received**, so that **I do not call reception to check**.

* **Scenario 4.1: confirmation**  
  Given a valid form  
  When the guest submits it  
  Then the API returns HTTP 201 with the request in state `CREATED`, and the guest is taken to the live status view of that request
* **Scenario 4.2: tapping twice**  
  Given a valid form  
  When the guest taps the submit button twice before the response arrives  
  Then exactly one request is created
* **Scenario 4.3: connection problem**  
  Given a valid form and a network failure during submission  
  When the submission fails  
  Then the guest sees an error message, the entered category and description are kept, and the guest can try again

What the guest sees after submission is covered in [backend-realtime.md](backend-realtime.md), US-RT-04.

## 3. Design decisions

**D-FORM-1. The description is required, with a limit of 500 characters.**
Reason: the charter lists the description as a step of the flow and marks only the photo as optional. The AI triage also needs text to work with. The limit keeps the staff screen readable and bounds the cost of each AI call.

**D-FORM-2. Photos are private.**
Reason: a photo shows the inside of a guest's room. It can be opened by the staff of the request's department, by managers and admins, and by a guest with the QR token of that room, under the same 24-hour rule as the request itself ([backend-qr-access.md](backend-qr-access.md), D-QR-3).

**D-FORM-3. One photo per request, 5 MB at most, JPEG, PNG or WebP.**
Reason: one photo is enough to show a fault, and the storage is on a free tier. The three formats cover what phone cameras and browsers produce.

**D-FORM-4. The category the guest chose is never replaced silently.**
Reason: the AI may suggest another category ([ai-triage.md](ai-triage.md), US-AI-02), but the request stays in the guest's category until a manager changes it.
