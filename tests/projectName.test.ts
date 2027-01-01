import test from 'node:test';
import assert from 'node:assert/strict';
import { extract } from '../src/engine';
import { projectName } from '../src/projectName';

test('Project name uses the confirmed work and ignores supplied assets and personal details', () => {
  assert.equal(
    projectName(
      extract('Contact nora@example.com. Make a workshop registration form. We supply the poster.'),
    ),
    'Workshop registration form',
  );
});

test('Project name does not promote uncertain or excluded work', () => {
  assert.equal(projectName(extract('Maybe a dashboard. No website.')), 'Untitled project');
});

test('Project name is short and deduplicates repeated deliverables', () => {
  assert.equal(
    projectName(extract('Make a poster and flyer. Poster due Friday. We need a website.')),
    'Poster & flyer',
  );
});
