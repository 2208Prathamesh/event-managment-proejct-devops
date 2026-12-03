// Alternative Jenkins declarative pipeline (mirrors the GitHub Actions workflow)
pipeline {
  agent any
  tools { nodejs 'node20' }
  environment {
    IMAGE = "eventhub-app:${env.BUILD_NUMBER}"
    DB_PATH = ':memory:'
    NODE_ENV = 'test'
  }
  stages {
    stage('Checkout') { steps { checkout scm } }
    stage('Install') { steps { sh 'npm ci' } }
    stage('Lint') { steps { sh 'npm run lint' } }
    stage('Test') {
      steps { sh 'npm run test:coverage' }
      post { always { archiveArtifacts artifacts: 'coverage/**', allowEmptyArchive: true } }
    }
    stage('Security audit') { steps { sh 'npm audit --omit=dev --audit-level=high' } }
    stage('Docker build') { steps { sh 'docker build -t $IMAGE .' } }
    stage('Deploy') {
      when { branch 'main' }
      steps { sh 'EVENTHUB_IMAGE=$IMAGE docker compose up -d eventhub' }
    }
  }
  post { always { cleanWs() } }
}
