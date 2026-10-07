# Requirements: Languages and Accessibility

Source: Project Charter, section 3, "Turkish and English interface, accessibility", "Hotel guests" and "Operational staff".

## 1. Scope

| Interface | Languages | Accessibility target |
|---|---|---|
| Guest (`/g/:qrToken`) | Turkish, English | WCAG 2.1 level AA |
| Staff (`/staff`) | Turkish, English | WCAG 2.1 level AA |
| Admin and dashboard (`/admin`) | Turkish, English | WCAG 2.1 level AA |

WCAG is the international standard for accessible web pages. Level AA is the level most laws and public tenders ask for.

## 2. User stories: languages

Each scenario maps to one functional test under `tests/`.

### US-I18N-01. Use the interface in my language

As a **guest**, I want **the interface to open in a language I can read**, so that **I can make a request without help**.

* **Scenario 1.1: Turkish browser**  
  Given a phone whose browser language is Turkish  
  When the guest opens the QR link  
  Then the interface is in Turkish
* **Scenario 1.2: any other language**  
  Given a phone whose browser language is German  
  When the guest opens the QR link  
  Then the interface is in English
* **Scenario 1.3: switch by hand**  
  Given the interface in English and a half-filled form  
  When the guest switches to Turkish  
  Then every text is in Turkish and what the guest typed is still there
* **Scenario 1.4: the choice is remembered**  
  Given a guest who switched to Turkish  
  When they open the QR link again on the same phone  
  Then the interface is in Turkish

### US-I18N-02. Nothing is left untranslated

As a **guest**, I want **every text to be in the language I chose**, so that **I am not stopped by one word I cannot read**.

* **Scenario 2.1: every text exists in both languages**  
  Given the Turkish and the English text files  
  When they are compared  
  Then each has exactly the same set of keys and no empty value
* **Scenario 2.2: category names**  
  Given a category with a Turkish and an English name  
  When the form is shown in English  
  Then the English name is shown
* **Scenario 2.3: error messages**  
  Given a submission that the API rejects  
  When the error is shown to the guest  
  Then the message is in the selected language

### US-I18N-03. See what the guest actually wrote

As a **staff member**, I want to **read the description exactly as the guest wrote it**, so that **nothing is changed between the guest and me**.

* **Scenario 3.1: description is not translated**  
  Given a staff interface in Turkish and a request with an English description  
  When the staff member opens the request  
  Then the description is shown in English as written, and the labels around it are in Turkish

### US-I18N-04. Read dates and times the local way

As a **user of any interface**, I want **dates and times in the format of my language and in the hotel's time**, so that **"03/04" does not mean two different days**.

* **Scenario 4.1: format follows the language**  
  Given a request created on 3 April at 14:05 hotel time  
  When it is shown in Turkish and then in English  
  Then both show the same moment in hotel time, each in the date format of its language

## 3. User stories: accessibility

### US-A11Y-01. Understand every button

As a **staff member with little technical experience**, I want **every button to say what it does**, so that **I do not have to guess what an icon means**.

* **Scenario 1.1: no icon-only buttons**  
  Given any page of the three interfaces  
  When its buttons are inspected  
  Then every button has a visible text label
* **Scenario 1.2: every field has a label**  
  Given any form  
  When its fields are inspected  
  Then every field has a visible label that is linked to it for assistive technology

### US-A11Y-02. Use the interface without a mouse or without sight

As a **guest who uses a keyboard or a screen reader**, I want to **complete a request with it**, so that **I am not sent back to the phone**.

* **Scenario 2.1: keyboard only**  
  Given the guest form  
  When the guest uses only the keyboard  
  Then they can choose a category, write a description, submit the request and reach the status view, and the focused element is always visibly marked
* **Scenario 2.2: status changes are announced**  
  Given a guest on the status view with a screen reader  
  When the status of the request changes  
  Then the screen reader announces the new status without the guest moving focus
* **Scenario 2.3: errors are announced**  
  Given a form submitted with a missing category  
  When the error appears  
  Then the screen reader announces it and focus moves to the field with the error

### US-A11Y-03. Notice a new request without sound

As a **staff member who cannot hear the alert or has the sound off**, I want **a new request to be visible as well as audible**, so that **I do not miss it**.

* **Scenario 3.1: alert is not sound only**  
  Given a staff screen with the sound off  
  When a new request arrives  
  Then the request is visibly highlighted and a text notice says that a new request arrived

### US-A11Y-04. Read the screen in real conditions

As a **user in a dim corridor or bright sunlight, or with weak eyesight**, I want **clear and large enough text and controls**, so that **I can read and tap without mistakes**.

* **Scenario 4.1: contrast**  
  Given any page  
  When its text and background colours are measured  
  Then the contrast ratio is at least 4.5 to 1 for normal text and 3 to 1 for large text
* **Scenario 4.2: meaning is not carried by colour alone**  
  Given the priority and the status of a request  
  When they are shown  
  Then each is shown as text, not only as a colour
* **Scenario 4.3: small screens and zoom**  
  Given a screen 320 pixels wide, or a page zoomed to 200 %  
  When any page is shown  
  Then all content is reachable without scrolling sideways
* **Scenario 4.4: touch targets**  
  Given the guest and staff interfaces on a phone  
  When their buttons are measured  
  Then each is at least 44 by 44 pixels

### US-A11Y-05. Catch accessibility problems automatically

As a **developer**, I want **an automated accessibility check on every page**, so that **a new change does not quietly break what worked**.

* **Scenario 5.1: automated check**  
  Given each page of the three interfaces  
  When the automated accessibility check runs in the end-to-end tests  
  Then it reports no violation of level A or AA

## 4. Design decisions

**D-I18N-1. Turkish for Turkish browsers, English for everyone else.**
Reason: the charter names two languages. English is the more likely second language of a foreign guest.

**D-I18N-2. Descriptions are not machine-translated.**
Reason: a wrong translation of "the socket is sparking" is worse than no translation. Staff see the original text together with the suggested category and priority, which do not depend on the language ([ai-triage.md](ai-triage.md)).

**D-I18N-3. The API returns error codes; the interface turns them into sentences.**
Reason: the backend does not need to know which language each user reads, and all texts stay in one place.

**D-A11Y-1. The target is WCAG 2.1 level AA.**
Reason: the charter asks for high contrast, labeled buttons and screen reader support. Level AA contains measurable criteria for all three, so "accessible" becomes something a test can pass or fail.

**D-A11Y-2. Automated checks are necessary but not enough.**
Reason: tools find missing labels and weak contrast, but not whether a screen reader user can actually finish a request. Scenarios 2.1 to 2.3 are therefore also checked by hand before each release.
