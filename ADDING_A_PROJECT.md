# How to add a project to this repo

Every project gets its own folder with its own README, plus one row in the table in the main README.

## 1. Get the latest version

Open a terminal in your local `questrom-projects` folder and run:

```
git pull
```

On a new computer, get a copy of the repo first:

```
git clone https://github.com/aashnasn/questrom-projects.git
cd questrom-projects
```

## 2. Create the project folder

Name it `COURSE-short-name`: the course code in capitals, then a short name in lowercase with hyphens. Examples: `BA777-human-or-agent`, `BA808-rag-benchmark`.

Copy in only what a reader needs:

```
BA000-project-name/
├── README.md        # Required
├── notebook.ipynb   # Final version only, with outputs saved
├── data/            # Small files only; link to large datasets instead
└── images/          # Charts and screenshots used in the README
```

## 3. Check the files before they go public

This repo is public, and deleted files stay visible in its history. Check for:

- [ ] **Secrets:** no passwords, API keys, tokens, service account files or database connection strings. Check notebook outputs and exported workflows (such as n8n JSON) too.
- [ ] **Personal details:** no email addresses, cloud project IDs or student information you don't want public. Use placeholders such as `your-gcp-project-id`.
- [ ] **Large files:** nothing over 100 MB, which GitHub rejects. The website's upload page only accepts files up to 25 MB.
- [ ] **Permission:** teammates agree to be named, the course allows posting the work, and the data's license allows sharing it.

## 4. Write the project README

Copy this into `README.md` in the project folder and fill it in:

````markdown
# Project Title

**The question this project answers, in one sentence.**

---

## Objective

What problem this solves, for whom, and how you approached it.

## Key results

- **Main finding**, with the number that supports it.
- Second finding.

![What the chart shows](images/chart.png)

## Repository contents

```
.
├── README.md
├── notebook.ipynb   # What it does
└── images/          # Charts
```

## How to run

1. What to install or set up.
2. What to run, and in what order.

## Limitations

- What the results do not show.

## Data

Source name, link and license.

## Team

Course, Boston University Questrom School of Business, team name.

- Name
````

## 5. Add it to the main README

Open the `README.md` at the top level of the repo and add one row at the bottom of the table:

```
| [Project Title](BA000-project-name/) | BA000 | The question, then the main result with a number. |
```

The folder name in the link must match exactly, including capitals.

## 6. Push it to GitHub

Replace the folder and project names with yours:

```
git add BA000-project-name README.md
git status
git commit -m "Add BA000 project name"
git push
```

Read the `git status` list before you commit. If a file shouldn't be there, run `git restore --staged path/to/file` to leave it out.

### Or upload in the browser

1. Open the repo on GitHub and choose **Add file → Upload files**.
2. Drag the whole project folder onto the page. This keeps its subfolders.
3. Write a commit message and select **Commit changes**.
4. Open the main `README.md`, select the pencil icon, add the table row and commit.
5. Run `git pull` on your computer so your local copy matches.

## 7. Check the result

- [ ] The link in the main README opens the project folder.
- [ ] Images show up in the project README.
- [ ] Notebooks open on GitHub. If one doesn't, add a Google Colab link or a PDF copy.

## If something goes wrong

| Problem | What to do |
|---|---|
| `git push` is rejected with "fetch first" | Run `git pull`, then `git push` again. |
| A file is over 100 MB | If you haven't committed yet, run `git restore --staged path/to/file` and link to the data instead. If you have, run `git reset --soft HEAD~1` first to undo that last, unpushed commit. |
| An image doesn't show | Check that the path and capitals match the file name exactly. |
| You pushed a password or key | Cancel or replace it with the provider right away. Deleting the file is not enough, because it stays in the history. |
