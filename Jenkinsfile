
pipeline {
    agent {
        label 'rootless-docker'
    }

    stages {

        stage('Environment Check') {
            steps {
                sh '''
                    echo "===== SYSTEM ====="
                    whoami
                    pwd

                    echo "===== DOCKER ====="
                    docker --version
                    docker compose version

                    echo "===== PROJECT FILES ====="
                    ls -la
                    ls -la client
                    ls -la server
                '''
            }
        }

        stage('Frontend Quality Check') {
            steps {
                sh '''
                    docker run --rm \
                        -v "$PWD/client:/app" \
                        -w /app \
                        node:22-alpine \
                        sh -c "npm install && npm run lint && npm run build"
                '''
            }
        }

        stage('Build Docker Images') {
            steps {
                sh '''
                    docker compose build backend frontend
                '''
            }
        }

        stage('Backend Validation') {
            steps {
                sh '''
                    docker run --rm student-task-backend:latest \
                        bun build index.ts --target=bun --outdir=/tmp/backend-check
                '''
            }
        }

        stage('Deploy Application') {
            steps {
                sh '''
                    docker compose up -d
                '''
            }
        }

        stage('Deployment Verification') {
            steps {
                sh '''
                    docker compose ps
                '''
            }
        }
    }
}
