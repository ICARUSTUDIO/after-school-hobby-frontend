// address of my server on render
const API = 'https://m01136849-after-school-hobby-backend.onrender.com'

let app = Vue.createApp({
    data() {
        return {
            siteName: 'After Bell',
            currency: 'Rs',
            showLessons: true,
            loading: true,
            sending: false,
            sortBy: 'topic',
            sortOrder: 'asc',
            openLesson: null,
            search: '',
            teacherId: '',
            name: '',
            phone: '',
            orderMessage: '',
            errorMessage: '',
            lessons: [],
            teachers: [],
            enrolment: {},
            cart: []
        }
    },

    // this runs when the page loads
    created() {
        this.getLessons()
        this.getTeachers()
    },

    methods: {
        // get all the lessons from the server
        getLessons() {
            this.loading = true

            fetch(API + '/lessons')
                .then(response => response.json())
                .then(data => {
                    this.lessons = data
                    this.loading = false
                })
                .catch(error => {
                    this.errorMessage = 'Could not load the lessons, is the server running?'
                    this.loading = false
                })
        },

        // get all the teachers for the dropdown
        getTeachers() {
            fetch(API + '/teachers')
                .then(response => response.json())
                .then(data => {
                    this.teachers = data
                })
        },

        // send what was typed to the server and show the results
        searchLessons() {
            this.teacherId = ''

            fetch(API + '/search?q=' + this.search)
                .then(response => response.json())
                .then(data => {
                    this.lessons = data
                })
        },

        // show only the lessons of the teacher picked in the dropdown
        pickTeacher() {
            this.search = ''

            // "All teachers" was picked
            if (this.teacherId == '') {
                this.getLessons()
                return
            }

            fetch(API + '/teachers/' + this.teacherId + '/lessons')
                .then(response => response.json())
                .then(data => {
                    this.lessons = data
                })
        },

        // find the name of the teacher for a lesson
        teacherName(lesson) {
            for (let i = 0; i < this.teachers.length; i++) {
                let teacher = this.teachers[i]

                if (teacher.lessonIds.includes(lesson._id)) {
                    return teacher.firstName + ' ' + teacher.lastName
                }
            }
            return ''
        },

        // count how many times a lesson is in the cart
        countInCart(lesson) {
            let count = 0

            for (let i = 0; i < this.cart.length; i++) {
                if (this.cart[i]._id == lesson._id) {
                    count++
                }
            }
            return count
        },

        // spaces in the database minus the ones in the cart
        spacesLeft(lesson) {
            return lesson.space - this.countInCart(lesson)
        },

        addToCart(lesson) {
            if (this.spacesLeft(lesson) > 0) {
                this.cart.push(lesson)
                this.orderMessage = ''
            }
        },

        removeFromCart(index) {
            this.cart.splice(index, 1)

            // nothing left in the cart so go back to the lessons
            if (this.cart.length == 0) {
                this.showLessons = true
            }
        },

        // switch between the lessons page and the cart page
        toggleCart() {
            if (this.showLessons == true) {
                this.showLessons = false
            } else {
                this.showLessons = true
            }
        },

        // open the details of a lesson, or close them if they are already open
        toggleDetails(id) {
            if (this.openLesson == id) {
                this.openLesson = null
            } else {
                this.openLesson = id
                this.getEnrolment(id)
            }
        },

        // get how many spaces have already been bought for a lesson
        getEnrolment(id) {
            fetch(API + '/enrolment/' + id)
                .then(response => response.json())
                .then(data => {
                    this.enrolment[id] = data.enrolment
                })
        },

        checkout() {
            this.sending = true
            this.errorMessage = ''

            // orderLessons = what goes in the order
            // newSpaces = the new number of spaces for each lesson
            let orderLessons = []
            let newSpaces = []

            for (let i = 0; i < this.cart.length; i++) {
                let lesson = this.cart[i]

                // check if this lesson is already in the list
                let alreadyAdded = false
                for (let j = 0; j < orderLessons.length; j++) {
                    if (orderLessons[j].lessonId == lesson._id) {
                        alreadyAdded = true
                    }
                }

                if (alreadyAdded == false) {
                    orderLessons.push({
                        lessonId: lesson._id,
                        topic: lesson.topic,
                        spaces: this.countInCart(lesson)
                    })
                    newSpaces.push({
                        id: lesson._id,
                        space: this.spacesLeft(lesson)
                    })
                }
            }

            let order = {
                name: this.name,
                phone: this.phone,
                lessons: orderLessons,
                totalSpaces: this.cart.length,
                totalPrice: this.cartTotal
            }

            // 1. save the order with POST
            fetch(API + '/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(order)
            })
                .then(response => response.json())
                .then(data => {
                    // 2. update the spaces of each lesson with PUT
                    for (let i = 0; i < newSpaces.length; i++) {
                        fetch(API + '/lessons/' + newSpaces[i].id, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ space: newSpaces[i].space })
                        })
                    }

                    // 3. change the spaces on the page too
                    for (let i = 0; i < this.lessons.length; i++) {
                        for (let j = 0; j < newSpaces.length; j++) {
                            if (this.lessons[i]._id == newSpaces[j].id) {
                                this.lessons[i].space = newSpaces[j].space
                            }
                        }
                    }

                    // 4. show the message and clear everything
                    this.orderMessage = 'Thank you ' + this.name + ', your order has been submitted!'
                    this.cart = []
                    this.name = ''
                    this.phone = ''
                    this.enrolment = {}
                    this.showLessons = true
                    this.sending = false
                })
                .catch(error => {
                    this.errorMessage = 'Something went wrong sending your order, please try again.'
                    this.sending = false
                })
        },

        // colour of the "spaces left" badge
        spaceColour(space) {
            if (space == 0) {
                return 'none-left'
            }
            if (space <= 2) {
                return 'few-left'
            }
            return 'lots-left'
        }
    },

    computed: {
        // the lessons sorted by what was picked in the sort dropdown
        sortedLessons() {
            let list = this.lessons.slice()

            list.sort((a, b) => {
                let first = a[this.sortBy]
                let second = b[this.sortBy]

                // for spaces use what's left after the cart
                if (this.sortBy == 'space') {
                    first = this.spacesLeft(a)
                    second = this.spacesLeft(b)
                }

                // so "art" and "Art" are sorted the same
                if (typeof first == 'string') {
                    first = first.toLowerCase()
                    second = second.toLowerCase()
                }

                let result = 0
                if (first < second) {
                    result = -1
                }
                if (first > second) {
                    result = 1
                }

                // descending is just ascending flipped
                if (this.sortOrder == 'desc') {
                    result = result * -1
                }
                return result
            })

            return list
        },

        // add up the prices of everything in the cart
        cartTotal() {
            let total = 0
            for (let i = 0; i < this.cart.length; i++) {
                total = total + this.cart[i].price
            }
            return total
        },

        // name can only have letters and spaces
        nameValid() {
            let pattern = /^[A-Za-z ]+$/
            return pattern.test(this.name) && this.name.trim() != ''
        },

        // phone can only have numbers
        phoneValid() {
            let pattern = /^[0-9]+$/
            return pattern.test(this.phone)
        }
    }
})

app.mount('#app')