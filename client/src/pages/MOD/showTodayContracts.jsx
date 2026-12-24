import React, { useState, useEffect } from 'react';

// Utility function to format date as YYYY-MM-DD for comparison
const formatDate = (date) => {
  return new Date(date).toISOString().split('T')[0];
};

const ShowTodayContracts = () => { // Change here: Capitalize the function name
  const [shtators, setShtators] = useState([]);
  const [shtatorrefs, setShtatorrefs] = useState([]);
  const [filteredShtatorrefs, setFilteredShtatorrefs] = useState([]);
  const [searchDate, setSearchDate] = useState(formatDate(new Date())); // default to today's date

  useEffect(() => {
    // Fetch data from Shtator API
    const fetchShtators = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/shtator');
        const data = await response.json();
        setShtators(data);
      } catch (error) {
        console.error('Error fetching Shtator:', error);
      }
    };

    // Fetch data from Shtatorref API
    const fetchShtatorrefs = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/shtatorref');
        const data = await response.json();
        setShtatorrefs(data);
      } catch (error) {
        console.error('Error fetching Shtatorref:', error);
      }
    };

    fetchShtators();
    fetchShtatorrefs();
  }, []);

  useEffect(() => {
    // Filter the Shtatorrefs based on the selected search date
    const filtered = shtatorrefs.filter((shtatorref) => 
      formatDate(shtatorref.ShtatorrefStartDate) === searchDate
    );
    setFilteredShtatorrefs(filtered);
  }, [searchDate, shtatorrefs]);

  const handleDateChange = (e) => {
    setSearchDate(e.target.value);
  };

  return (
    <div>
      <h1>Search Shtatorrefs by Start Date</h1>

      {/* Date Picker for Selecting the Search Date */}
      <label>
        Select Date:
        <input
          type="date"
          value={searchDate}
          onChange={handleDateChange}
        />
      </label>

      {/* Display the Filtered Shtatorrefs */}
      <ul>
        {filteredShtatorrefs.length > 0 ? (
          filteredShtatorrefs.map((shtatorref) => (
            <li key={shtatorref.id}>
              Name: {shtatorref.ShtatorrefName} <br />
              Start Date: {formatDate(shtatorref.ShtatorrefStartDate)} <br />
              Shtator ID: {shtatorref.ShtatorId || 'N/A'}
            </li>
          ))
        ) : (
          <li>No Shtatorrefs found for the selected date.</li>
        )}
      </ul>
    </div>
  );
};

export default ShowTodayContracts; // Ensure the export name matches the function name
