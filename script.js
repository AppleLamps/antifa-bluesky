class BlueskyPostsViewer {
    constructor() {
        this.allPosts = [];
        this.filteredPosts = [];
        this.displayedPosts = [];
        this.postsPerPage = 50; // Start with 50 posts for better performance
        this.currentPage = 0;
        this.isLoading = false;
        
        this.initializeElements();
        this.attachEventListeners();
        this.loadData();
    }

    initializeElements() {
        this.elements = {
            totalPosts: document.getElementById('total-posts'),
            filteredPosts: document.getElementById('filtered-posts'),
            searchInput: document.getElementById('search'),
            usernameFilter: document.getElementById('username-filter'),
            dateFrom: document.getElementById('date-from'),
            dateTo: document.getElementById('date-to'),
            sortBy: document.getElementById('sort-by'),
            clearFilters: document.getElementById('clear-filters'),
            loading: document.getElementById('loading'),
            postsGrid: document.getElementById('posts-grid'),
            loadMore: document.getElementById('load-more'),
            currentShowing: document.getElementById('current-showing'),
            totalFiltered: document.getElementById('total-filtered')
        };
    }

    attachEventListeners() {
        // Debounced search
        let searchTimeout;
        this.elements.searchInput.addEventListener('input', () => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => this.applyFilters(), 300);
        });

        // Filter change events
        this.elements.usernameFilter.addEventListener('change', () => this.applyFilters());
        this.elements.dateFrom.addEventListener('change', () => this.applyFilters());
        this.elements.dateTo.addEventListener('change', () => this.applyFilters());
        this.elements.sortBy.addEventListener('change', () => this.applyFilters());
        
        // Clear filters
        this.elements.clearFilters.addEventListener('click', () => this.clearAllFilters());
        
        // Load more posts
        this.elements.loadMore.addEventListener('click', () => this.loadMorePosts());

        // Infinite scroll (optional)
        window.addEventListener('scroll', () => {
            if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 1000) {
                this.loadMorePosts();
            }
        });
    }

    async loadData() {
        try {
            this.elements.loading.style.display = 'block';
            const response = await fetch('bluesky_simple_I_am_antifa_20250918_012002.json');
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            this.allPosts = await response.json();
            
            // Process dates and prepare data
            this.allPosts = this.allPosts.map(post => ({
                ...post,
                dateObj: new Date(post.date),
                formattedDate: this.formatDate(new Date(post.date))
            }));

            this.populateUsernameFilter();
            this.applyFilters();
            
        } catch (error) {
            console.error('Error loading data:', error);
            this.elements.loading.innerHTML = `
                <div class="empty-state">
                    <h3>Error loading posts</h3>
                    <p>Could not load the posts data. Please make sure the JSON file is in the same directory as this HTML file.</p>
                    <p>Error: ${error.message}</p>
                </div>
            `;
        }
    }

    populateUsernameFilter() {
        const uniqueUsernames = [...new Set(this.allPosts.map(post => post.account_name))].sort();
        
        this.elements.usernameFilter.innerHTML = '<option value="">All users</option>';
        uniqueUsernames.forEach(username => {
            const option = document.createElement('option');
            option.value = username;
            option.textContent = `@${username}`;
            this.elements.usernameFilter.appendChild(option);
        });
    }

    setDateRangeDefaults() {
        if (this.allPosts.length > 0) {
            const dates = this.allPosts.map(post => post.dateObj);
            const minDate = new Date(Math.min(...dates));
            const maxDate = new Date(Math.max(...dates));
            
            this.elements.dateFrom.value = this.formatDateForInput(minDate);
            this.elements.dateTo.value = this.formatDateForInput(maxDate);
        }
    }

    formatDate(date) {
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    getRelativeTime(date) {
        const now = new Date();
        const diffMs = now - date;
        const diffSecs = Math.floor(diffMs / 1000);
        const diffMins = Math.floor(diffSecs / 60);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);

        if (diffDays > 7) {
            return this.formatDate(date);
        } else if (diffDays > 0) {
            return `${diffDays}d`;
        } else if (diffHours > 0) {
            return `${diffHours}h`;
        } else if (diffMins > 0) {
            return `${diffMins}m`;
        } else {
            return 'just now';
        }
    }

    formatDateForInput(date) {
        return date.toISOString().split('T')[0];
    }

    applyFilters() {
        const searchTerm = this.elements.searchInput.value.toLowerCase().trim();
        const selectedUsername = this.elements.usernameFilter.value;
        const dateFrom = this.elements.dateFrom.value ? new Date(this.elements.dateFrom.value) : null;
        const dateTo = this.elements.dateTo.value ? new Date(this.elements.dateTo.value + 'T23:59:59') : null;
        const sortBy = this.elements.sortBy.value;

        // Filter posts
        this.filteredPosts = this.allPosts.filter(post => {
            // Search filter
            if (searchTerm && !post.content.toLowerCase().includes(searchTerm) && 
                !post.account_name.toLowerCase().includes(searchTerm)) {
                return false;
            }

            // Username filter
            if (selectedUsername && post.account_name !== selectedUsername) {
                return false;
            }

            // Date range filter
            if (dateFrom && post.dateObj < dateFrom) {
                return false;
            }
            if (dateTo && post.dateObj > dateTo) {
                return false;
            }

            return true;
        });

        // Sort posts
        this.sortPosts(sortBy);

        // Reset pagination and display
        this.currentPage = 0;
        this.displayPosts();
        this.updateStats();
    }

    sortPosts(sortBy) {
        switch (sortBy) {
            case 'date-asc':
                this.filteredPosts.sort((a, b) => a.dateObj - b.dateObj);
                break;
            case 'date-desc':
                this.filteredPosts.sort((a, b) => b.dateObj - a.dateObj);
                break;
            case 'username-asc':
                this.filteredPosts.sort((a, b) => a.account_name.localeCompare(b.account_name));
                break;
            case 'username-desc':
                this.filteredPosts.sort((a, b) => b.account_name.localeCompare(a.account_name));
                break;
        }
    }

    displayPosts(append = false) {
        if (!append) {
            this.elements.postsGrid.innerHTML = '';
            this.displayedPosts = [];
        }

        const startIndex = this.currentPage * this.postsPerPage;
        const endIndex = Math.min(startIndex + this.postsPerPage, this.filteredPosts.length);
        const postsToShow = this.filteredPosts.slice(startIndex, endIndex);

        if (postsToShow.length === 0 && !append) {
            this.showEmptyState();
            return;
        }

        const fragment = document.createDocumentFragment();
        const searchTerm = this.elements.searchInput.value.toLowerCase().trim();

        postsToShow.forEach((post, index) => {
            const postElement = this.createPostElement(post, searchTerm);
            postElement.style.animationDelay = `${index * 0.05}s`;
            fragment.appendChild(postElement);
        });

        this.elements.postsGrid.appendChild(fragment);
        this.displayedPosts.push(...postsToShow);

        // Show/hide load more button
        if (endIndex < this.filteredPosts.length) {
            this.elements.loadMore.classList.remove('hidden');
        } else {
            this.elements.loadMore.classList.add('hidden');
        }

        // Hide loading
        this.elements.loading.style.display = 'none';

        this.updatePaginationInfo();
    }

    createPostElement(post, searchTerm = '') {
        const postDiv = document.createElement('div');
        postDiv.className = 'post';

        let content = this.escapeHtml(post.content);
        if (searchTerm) {
            content = this.highlightSearchTerm(content, searchTerm);
        }

        // Clean up the username (remove .bsky.social if present)
        const cleanUsername = post.account_name.replace('.bsky.social', '');
        
        // Format the date to be more concise
        const dateStr = this.getRelativeTime(post.dateObj);

        postDiv.innerHTML = `
            <div class="post-header">
                <div class="post-avatar">
                    <svg><use href="#icon-user"/></svg>
                </div>
                <div class="post-meta">
                    <div class="post-author">
                        <span class="post-username">${this.escapeHtml(cleanUsername)}</span>
                        <span class="post-handle">@${this.escapeHtml(cleanUsername)}</span>
                    </div>
                    <div class="post-date">${dateStr}</div>
                </div>
            </div>
            <div class="post-content">${content}</div>
            <div class="post-actions">
                <a href="${this.escapeHtml(post.url)}" target="_blank" rel="noopener noreferrer" class="view-on-bluesky" onclick="event.stopPropagation()">
                    <svg><use href="#icon-external-link"/></svg>
                    View on Bluesky
                </a>
            </div>
        `;

        // Make the entire post clickable
        postDiv.addEventListener('click', (e) => {
            // Don't trigger if clicking on the link itself
            if (e.target.closest('.view-on-bluesky')) return;
            
            window.open(post.url, '_blank', 'noopener,noreferrer');
        });

        return postDiv;
    }

    highlightSearchTerm(text, searchTerm) {
        if (!searchTerm) return text;
        
        const regex = new RegExp(`(${this.escapeRegex(searchTerm)})`, 'gi');
        return text.replace(regex, '<span class="highlight">$1</span>');
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    escapeRegex(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    showEmptyState() {
        this.elements.postsGrid.innerHTML = `
            <div class="empty-state">
                <h3>No posts found</h3>
                <p>Try adjusting your filters or search terms.</p>
            </div>
        `;
        this.elements.loadMore.classList.add('hidden');
    }

    loadMorePosts() {
        if (this.isLoading || this.displayedPosts.length >= this.filteredPosts.length) {
            return;
        }

        this.isLoading = true;
        this.currentPage++;
        
        // Simulate slight delay for better UX
        setTimeout(() => {
            this.displayPosts(true);
            this.isLoading = false;
        }, 100);
    }

    updateStats() {
        this.elements.totalPosts.textContent = this.allPosts.length.toLocaleString();
        
        if (this.filteredPosts.length !== this.allPosts.length) {
            this.elements.filteredPosts.textContent = ` (${this.filteredPosts.length.toLocaleString()} filtered)`;
            this.elements.filteredPosts.style.display = 'inline';
        } else {
            this.elements.filteredPosts.style.display = 'none';
        }
    }

    updatePaginationInfo() {
        this.elements.currentShowing.textContent = this.displayedPosts.length.toLocaleString();
        this.elements.totalFiltered.textContent = this.filteredPosts.length.toLocaleString();
    }

    clearAllFilters() {
        this.elements.searchInput.value = '';
        this.elements.usernameFilter.value = '';
        this.elements.sortBy.value = 'date-desc';
        this.elements.dateFrom.value = '';
        this.elements.dateTo.value = '';
        this.applyFilters();
    }
}

// Initialize the app when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new BlueskyPostsViewer();
});

// Add some utility functions for performance monitoring
window.addEventListener('load', () => {
    console.log('Page loaded successfully');
    console.log(`Performance: ${performance.now().toFixed(2)}ms`);
});
