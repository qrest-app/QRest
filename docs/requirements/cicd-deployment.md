# Requirements: CI/CD and Deployment

Source: Project Charter, section 3, "CI/CD and deployment"; section 4, Backend Stack (GitHub Actions, Render for the API and the web app (Fly.io and Cloudflare Pages until the charter changes of 2026-11-23 and 2026-11-25), Docker); course syllabus, "Your Code" (deployment pipelines, branching and versioning, pull requests).

## 1. From a change to a running version

| Step | Trigger | What happens | Where it ends |
|---|---|---|---|
| Check | A pull request to `main` is opened or updated | The test suite runs and the result is shown on the pull request. | Nothing is deployed. |
| Staging | A pull request is merged to `main` | The tests run again. If they pass, the new version is deployed and its health check is called. | Staging environment |
| Release | A version tag `vMAJOR.MINOR.PATCH` is pushed | The tagged version is deployed and its health check is called. | Production environment |

The users of this document are the development team and the hotel manager. A guest never sees the pipeline, only its result: a version that works.

## 2. User stories

Each scenario maps to one functional test under `tests/`.

### US-CICD-01. Run the tests on every change

As a **developer**, I want **the tests to run automatically on every pull request**, so that **a change that breaks something is caught before it reaches `main`**.

* **Scenario 1.1: tests run on a pull request**  
  Given a pull request to `main`  
  When it is opened or a new commit is pushed to it  
  Then the pipeline installs the dependencies, runs the test suite and shows the result on the pull request
* **Scenario 1.2: a regression blocks the merge**  
  Given a test that is not on the list of expected failures  
  When it fails in the pipeline  
  Then the pipeline fails and the pull request cannot be merged
* **Scenario 1.3: a test that fails by design does not block** (D-CICD-1)  
  Given a test on the list of expected failures  
  When it fails in the pipeline  
  Then the pipeline does not fail because of it
* **Scenario 1.4: the list only gets shorter** (D-CICD-1)  
  Given a test on the list of expected failures  
  When it passes in the pipeline  
  Then the pipeline fails and asks for the test to be removed from the list

### US-CICD-02. Deploy without manual steps

As a **developer**, I want **a merged change to be deployed by the pipeline**, so that **nobody deploys by hand and every deployed version has passed the tests**.

* **Scenario 2.1: merge to `main` deploys to staging**  
  Given a pull request merged to `main`  
  When the tests pass on `main`  
  Then the new version is deployed to the staging environment
* **Scenario 2.2: failed tests stop the deployment**  
  Given a commit on `main` whose tests fail  
  When the pipeline runs  
  Then nothing is deployed and staging keeps the previous version
* **Scenario 2.3: a version tag releases to production** (D-CICD-2)  
  Given a commit on `main` that is running on staging  
  When the tag `v1.2.0` is pushed for that commit  
  Then that version is deployed to the production environment
* **Scenario 2.4: an unhealthy version does not replace a healthy one** (D-CICD-3)  
  Given a new version whose health check does not answer "ok" within 60 seconds after deployment  
  When the pipeline checks it  
  Then the deployment is marked as failed and the previous version keeps serving requests

### US-CICD-03. Know whether the application is running

As a **hotel manager**, I want **one address that says whether the system is working**, so that **a problem is noticed before guests report it**.

* **Scenario 3.1: healthy**  
  Given a running backend that can reach its database  
  When `GET /health` is called  
  Then the API returns HTTP 200 with status `ok`, the version that is running and the database check `up`
* **Scenario 3.2: database unreachable**  
  Given a running backend that cannot reach its database  
  When `GET /health` is called  
  Then the API returns HTTP 503 with status `down` and the database check `down`
* **Scenario 3.3: nothing sensitive is exposed** (D-CICD-4)  
  Given any state of the backend  
  When `GET /health` is called without a login  
  Then the response contains only the status, the version and the names and results of the checks

### US-CICD-04. Find out what happened from the logs

As a **developer**, I want **every request to leave one structured log line**, so that **I can find the cause of a problem without guessing**.

* **Scenario 4.1: one JSON line per request**  
  Given a running backend  
  When any request is handled  
  Then exactly one log line is written for it, as JSON, with a timestamp, a level, the HTTP method, the path, the status code, the duration in milliseconds and a request id
* **Scenario 4.2: the request id is returned to the caller**  
  Given any request  
  When the response is sent  
  Then it carries the request id in the `X-Request-Id` header, and the log line of that request has the same id
* **Scenario 4.3: no secrets in the logs** (D-CICD-5)  
  Given a login with a password and a guest request with a QR token  
  When both are handled  
  Then no log line contains the password, an access or refresh token, or the QR token

### US-CICD-05. Keep staging and production apart

As a **hotel manager**, I want **the test environment to be separate from the real one**, so that **a trial by the developers never touches real guest requests**.

* **Scenario 5.1: separate data**  
  Given a request created in the staging environment  
  When the production environment is queried  
  Then the request does not exist there
* **Scenario 5.2: configuration comes from the environment**  
  Given the backend started in production mode without its signing keys or its database address  
  When it starts  
  Then it stops with an error that names the missing setting, and serves no request
* **Scenario 5.3: no secret in the repository**  
  Given a commit that contains a signing key, a password or an API token  
  When the pipeline runs  
  Then the secret scan fails the pipeline

## 3. Design decisions

**D-CICD-1. Tests that fail by design do not fail the pipeline; every other failing test does.**
Reason: the acceptance tests are written before the code, so most of them fail until their feature is built. A pipeline that fails on them would block every merge; a pipeline that ignores failures would catch nothing. The pipeline therefore keeps a committed list of tests that are expected to fail.
Consequence: when a feature is finished, its tests are removed from the list in the same pull request. Scenario 1.4 makes this mandatory, so a test that once passed can never fail again unnoticed.

**D-CICD-2. A merge to `main` deploys to staging. A version tag deploys to production.**
Reason: the charter asks for a deployment on every merge and for two environments. Staging takes every merge, so problems appear there first. Production changes only when the team decides to release, and the tag gives each release a name that can be shown in the demo and rolled back to.
Rejected alternative: deploy every merge to production. One unfinished feature merged before a demo would be live at once.

**D-CICD-3. A deployment counts as successful only after the health check of the new version answers "ok".**
Reason: "the deploy command finished" does not mean "the application works". The same check is used by the pipeline and by the hosting platform.

**D-CICD-4. The health address needs no login and shows no configuration.**
Reason: the hosting platform and the pipeline must be able to call it without credentials. Because anyone can call it, it shows only what is needed to answer "is it working, and which version".

**D-CICD-5. Logs are JSON, one line per event, and never contain credentials.**
Reason: JSON lines can be searched and filtered by field on the hosting platform. Logs are read by more people and kept longer than the database, so a password or a QR token in a log line is a leak. Paths that contain a QR token are logged as `/g/:qrToken`.

**D-CICD-6. Every service of the pipeline and of both environments stays on a free tier.**
Reason: the charter requires always-free cloud services. Consequence: one backend instance per environment, and no pipeline step may depend on a paid feature.
